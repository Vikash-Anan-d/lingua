import * as ort from './ort.wasm.min.mjs';
import files from './files.js';

// Only public model weights are cached. Text stays in this worker.
export async function asset(parts,base=import.meta.url,progress=()=>{}){
  const cache=await globalThis.caches?.open('lingua-sentences-v1').catch(()=>null);
  const data=[];
  for(const [name,size] of parts){
    const url=new URL(name,base);
    const saved=await cache?.match(url).catch(()=>null);
    const response=saved||await fetch(url,{credentials:'same-origin'});
    if(!response.ok)throw Error('Sentence model download failed');
    const bytes=await response.arrayBuffer();
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    const id=Array.from(hash.subarray(0,8),x=>x.toString(16).padStart(2,'0')).join('');
    if(bytes.byteLength!==size||!name.includes(id)){
      await cache?.delete(url).catch(()=>{});
      throw Error('Bad model file');
    }
    if(!saved&&cache)await cache.put(url,new Response(bytes)).catch(()=>{});
    data.push(bytes);progress(size);
  }
  const stream=new Blob(data).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream);
}

// Unigram SentencePiece segmentation. Retain the last piece of each word so
// only boundaries BETWEEN original words can become translated captions.
export function tokenizer(pieces){
  const vocab=new Map(pieces.map(([key,score],id)=>[key,{score,id}]));
  const width=pieces.reduce((w,[p])=>Math.max(w,p.length),0);
  return word=>{
    const t='▁'+word.normalize('NFKC').toLowerCase().replaceAll('’',"'");
    const n=t.length,score=new Float64Array(n+1).fill(-Infinity);
    const prev=new Int32Array(n+1),ids=new Int32Array(n+1);
    score[0]=0;
    for(let i=0;i<n;i++){
      for(let end=i+1;end<=Math.min(n,i+width);end++){
        const item=vocab.get(t.slice(i,end));
        if(!item&&end>i+1)continue;
        const candidate=score[i]+(item?.score??-32);
        if(candidate>score[end]){
          score[end]=candidate;prev[end]=i;ids[end]=item?.id??0;
        }
      }
    }
    const path=[];
    for(let j=n;j>0;j=prev[j])path.push(ids[j]);
    return path.reverse();
  };
}

export async function loadModel(){
  const [vocab,runtime,model]=await Promise.all([
    asset(files.vocab).then(r=>r.json()),
    asset(files.runtime).then(r=>r.arrayBuffer()),
    asset(files.weights).then(r=>r.arrayBuffer())
  ]);
  const encode=tokenizer(vocab);
  ort.env.wasm.numThreads=1;
  ort.env.wasm.proxy=false;
  ort.env.wasm.wasmPaths={mjs:new URL('./ort-wasm-simd-threaded.mjs',import.meta.url).href};
  ort.env.wasm.wasmBinary=new Uint8Array(runtime);
  const session=await ort.InferenceSession.create(new Uint8Array(model),{executionProviders:['wasm'],graphOptimizationLevel:'all'});
  ort.env.wasm.wasmBinary=undefined;
  return async text=>{
    const words=text.trim().split(/\s+/u),last=[],ids=[1];
    for(const word of words){
      ids.push(...encode(word.slice(0,64).replace(/[.,!?;:]+$/u,'')||word));
      if(ids.length>=255)return [];
      last.push(ids.length-1);
    }
    ids.push(2);
    const input_ids=new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[1,ids.length]);
    const outputs=await session.run({input_ids});
    const prob=outputs['/Gather_output_0'].data,post=outputs.post_preds.data;
    const marks=last.map(i=>({p:prob[i],mark:Number(post[i])}));
    for(const value of Object.values(outputs))value.dispose();
    input_ids.dispose();
    return marks;
  };
}
