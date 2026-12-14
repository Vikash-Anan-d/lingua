// Run multilingual speech inference outside the UI thread. Audio never leaves this worker.
let ready, asr, Tensor, codes;
const report=message=>postMessage({kind:'progress',message});
async function prepare(){
  report('Loading speech engine…');
  const lib=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6/dist/transformers.min.js');
  Tensor=lib.Tensor;
  lib.env.allowLocalModels=false;
  lib.env.backends.onnx.wasm.numThreads=1;
  const downloads={};
  asr=await lib.pipeline('automatic-speech-recognition','onnx-community/whisper-tiny',{
    dtype:'q8',device:'wasm',
    progress_callback(p){
      if(p.status!=='progress')return;
      downloads[p.file]=p.loaded||0;
      const mb=Object.values(downloads).reduce((a,b)=>a+b,0)/1048576;
      report('Loading speech model · '+mb.toFixed(1)+' MB');
    }
  });
  codes=Object.entries(asr.model.generation_config.lang_to_id||{}).map(([key,id])=>[key.slice(2,-2),id]);
  if(!codes.length)throw Error('Language tokens missing.');
}
async function transcribe(samples,language){
  const {input_features}=await asr.processor(samples);
  let source=language,confidence=1;
  if(!source||source==='auto'){
    const decoder_input_ids=new Tensor('int64',BigInt64Array.of(50258n),[1,1]);
    const out=await asr.model.forward({input_features,decoder_input_ids});
    const scores=out.logits.data;
    let best=-Infinity;
    for(const [code,id] of codes)if(scores[id]>best){source=code;best=scores[id]}
    confidence=1/codes.reduce((v,[,id])=>v+Math.exp(scores[id]-best),0);
    for(const value of Object.values(out))value?.dispose?.();
  }
  const ids=await asr.model.generate({inputs:input_features,language:source,task:'transcribe',max_new_tokens:96,num_beams:1,do_sample:false,no_repeat_ngram_size:4});
  const text=asr.tokenizer.batch_decode(ids,{skip_special_tokens:true})[0].trim();
  return {text,source,confidence};
}
onmessage=async({data})=>{
  try{
    await (ready??=prepare());
    if(data.kind==='load')postMessage({kind:'ready'});
    else postMessage({kind:'result',...(await transcribe(data.samples,data.language))});
  }catch(e){postMessage({kind:'failure',message:e.message})}
};
