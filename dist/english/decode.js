import * as ort from '../context/ort.wasm.min.mjs';
import {asset} from '../context/infer.js';
import runtimeFiles from '../context/files.js';
import files from './files.js';
import {features} from './features.js';
import {normalizeSpeech} from '../routing.js';

// Reverse GPT-2 byte-level BPE before decoding multibyte place names.
const byteMap=new Map();
for(let i=0,extra=256;i<256;i++){
  const direct=i>=33&&i<=126||i>=161&&i<=172||i>=174;
  byteMap.set(String.fromCharCode(direct?i:extra++),i);
}
function tokens(vocab){
  const bytes=vocab.map(t=>Array.from(t,c=>byteMap.get(c)));
  const utf8=new TextDecoder();
  return ids=>utf8.decode(Uint8Array.from(ids.flatMap(id=>bytes[id]))).trim();
}
// Remove only consecutive decoder echoes within one window. A following
// speaker can legitimately repeat the same words in a separate turn.
export function cleanPass(raw,seconds,loop){
  let text=raw.trim().replace(/\s+([,.?!])/g,'$1');
  if(loop)text=text.replace(/([.?!])\s+[^.?!]{1,14}$/, '$1');
  if(seconds<2||loop){
    text=text.replace(/^(.{1,48}?)[,.!?]?(?:\s+\1[,.!?]?)+$/i,'$1');
  }
  return text;
}
export async function loadEnglish(progress){
  const get=parts=>asset(parts,import.meta.url,progress);
  const [runtime,meta]=await Promise.all([
    asset(runtimeFiles.runtime).then(r=>r.arrayBuffer()),get(files.meta).then(r=>r.json())
  ]);
  ort.env.wasm.numThreads=1;
  ort.env.wasm.proxy=false;
  ort.env.wasm.wasmPaths={mjs:new URL('../context/ort-wasm-simd-threaded.mjs',import.meta.url).href};
  ort.env.wasm.wasmBinary=new Uint8Array(runtime);
  const open=async parts=>{
    const buffer=await (await get(parts)).arrayBuffer();
    return ort.InferenceSession.create(new Uint8Array(buffer),{executionProviders:['wasm'],graphOptimizationLevel:'all'});
  };
  const encoder=await open(files.encoder);
  ort.env.wasm.wasmBinary=undefined;
  const decoder=await open(files.decoder);
  const decode=tokens(meta.vocab);
  const cacheNames=decoder.inputNames.filter(x=>x.startsWith('past_key_values.'));
  const eot=50256, sot=50257, noTime=50362;
  return async (samples,{cancelled=()=>false,partial=()=>{},prompt=[]}={})=>{
    const seconds=samples.length/16000;
    const frames=Math.min(3000,Math.max(520,Math.ceil((seconds+1.65)*5)*20));
    const input_features=new ort.Tensor('float32',features(normalizeSpeech(samples),frames),[1,80,frames]);
    let output;
    try{output=await encoder.run({input_features})}finally{input_features.dispose()}
    const input={encoder_hidden_states:output.last_hidden_state};
    const ids=[];
    let confidence=0,loop=false,weakest=1;
    try{
      for(const key of cacheNames)input[key]=new ort.Tensor('float32',new Float32Array(0),[1,8,0,64]);
      for(let j=0;j<Math.min(160,Math.ceil(seconds*6)+9);j++){
        if(cancelled())return null;
        const previous=j?[ids.at(-1)]:(prompt.length?[50360,...prompt,sot,noTime]:[sot,noTime]);
        input.input_ids=new ort.Tensor('int64',BigInt64Array.from(previous,BigInt),[1,previous.length]);
        input.use_cache_branch=new ort.Tensor('bool',Uint8Array.of(j?1:0),[1]);
        const result=await decoder.run(input);
        input.input_ids.dispose();input.use_cache_branch.dispose();
        delete input.input_ids;delete input.use_cache_branch;
        const scores=result.logits.data.subarray(result.logits.data.length-51864);
        for(const i of meta.suppress)scores[i]=-Infinity;
        if(!j)scores[220]=-Infinity;
        let best=eot;
        for(let i=0;i<eot;i++)if(scores[i]>scores[best])best=i;
        let norm=0;
        for(let i=0;i<=eot;i++)if(scores[i]>scores[best]-16)norm+=Math.exp(scores[i]-scores[best]);
        confidence+=Math.log(norm);
        if(best!==eot&&/[a-z0-9]/i.test(meta.vocab[best]))weakest=Math.min(weakest,1/norm);
        result.logits.dispose();
        for(const key of cacheNames){
          const value=result[key.replace('past_key_values.','present.')];
          if(j&&key.includes('.encoder.'))value?.dispose();
          else{input[key].dispose();input[key]=value}
        }
        if(best===eot)break;
        ids.push(best);
        // Truncated audio can cause a loop. Stop on repeated 4-grams.
        if(ids.length>=8&&ids.slice(0,-4).some((x,i)=>x===ids.at(-4)&&
          ids[i+1]===ids.at(-3)&&ids[i+2]===ids.at(-2)&&ids[i+3]===best)){
          ids.splice(-4);loop=true;break;
        }
        if(j%4===3)partial(decode(ids));
      }
      const text=cleanPass(decode(ids),seconds,loop);
      const score=Math.exp(-confidence/(ids.length+1));
      return {text,ids,confidence:score,uncertain:score<.60||weakest<.24||loop};
    }finally{
      for(const v of Object.values(input))v.dispose();
    }
  };
}
