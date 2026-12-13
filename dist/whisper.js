// Run multilingual speech inference outside the UI thread. Audio never leaves this worker.
import {chooseLanguage,normalizeSpeech} from "./routing.js";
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
  const {input_features}=await asr.processor(normalizeSpeech(samples));
  let source=language,confidence=1,encoded;
  const model=asr.model;
  try{
    if(!source||source==='auto'||source==='en-hi'){
      // Reuse the same audio features for language scoring and text generation
      // with the pinned Transformers.js version. Fall back to its stock path.
      if(model._prepare_encoder_decoder_kwargs_for_generation&&Array.isArray(model.forward_params)){
        if(!model.forward_params.includes('encoder_outputs'))model.forward_params.push('encoder_outputs');
        const inputs=await model._prepare_encoder_decoder_kwargs_for_generation({
          inputs_tensor:input_features,model_inputs:{input_features},
          model_input_name:'input_features',generation_config:model.generation_config
        });
        encoded=inputs.encoder_outputs;
      }
      const decoder_input_ids=new Tensor('int64',BigInt64Array.of(50258n),[1,1]);
      const out=await model.forward({input_features,decoder_input_ids,...(encoded?{encoder_outputs:encoded}:{})});
      ({source,confidence}=chooseLanguage(codes,out.logits.data,language==='en-hi'));
      for(const value of Object.values(out))value?.dispose?.();
      decoder_input_ids.dispose?.();
    }
    // Show decoder progress without sending partial phrases to a translation service.
    let tokens=[],first=true,last='';
    const streamer={
      put(batch){
        if(first){first=false;return}
        tokens.push(...batch[0].map(Number));
        const text=asr.tokenizer.decode(tokens,{skip_special_tokens:true}).trim();
        if(text&&text!==last&&!text.includes('�')){
          postMessage({kind:'partial',text,source});last=text;
        }
      },end(){}
    };
    const ids=await model.generate({inputs:input_features,...(encoded?{encoder_outputs:encoded}:{}),language:source,
      task:'transcribe',max_new_tokens:72,num_beams:1,do_sample:false,no_repeat_ngram_size:4,streamer});
    const text=asr.tokenizer.batch_decode(ids,{skip_special_tokens:true})[0].trim();
    ids.dispose?.();
    return {text,source,confidence};
  }finally{encoded?.dispose?.();input_features.dispose?.()}
}
onmessage=async({data})=>{
  try{
    await (ready??=prepare());
    if(data.kind==='load')postMessage({kind:'ready'});
    else postMessage({kind:'result',...(await transcribe(data.samples,data.language))});
  }catch(e){postMessage({kind:'failure',message:e.message})}
};
