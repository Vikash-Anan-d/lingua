// A separate worker per language. Only the model assets are put in Cache Storage.
importScripts('./bank.js','./vosk.js');
let v,model,ptr;
const tracks=new Map(),block=8192;
async function load(code){
  const index=self.bank[code];
  v=await self.loadVosk();
  v.SetLogLevel(-1);
  const cache=await self.caches?.open('lingua-speech-v1').catch(()=>null);
  v.FS.mkdir('/speech');
  const file=v.FS.open('/model.tar.gz','w');
  let downloaded=0;
  try{
    for(const [name,size] of index){
      const url=new URL(name,self.location.href);
      const saved=await cache?.match(url).catch(()=>null);
      const response=saved||await fetch(url,{credentials:'same-origin'});
      if(!response.ok)throw Error('Speech download failed');
      const data=new Uint8Array(await response.arrayBuffer());
      if(data.byteLength!==size)throw Error('Incomplete speech download');
      const hash=await crypto.subtle.digest('SHA-256',data);
      const id=Array.from(new Uint8Array(hash).slice(0,6),n=>n.toString(16).padStart(2,'0')).join('');
      if(!name.includes(id)){await cache?.delete(url);throw Error('Invalid speech data')}
      if(!saved&&cache)await cache.put(url,new Response(data)).catch(()=>{});
      v.FS.write(file,data,0,size);
      downloaded+=size;
      postMessage({kind:'loading',downloaded});
    }
  }finally{v.FS.close(file)}
  await new Promise((resolve,reject)=>{
    const archive=v.ArchiveHelper.implement({onsuccess:resolve,onerror:reject});
    archive.Extract('/model.tar.gz','/speech',true);
  });
  v.FS.unlink('/model.tar.gz');
  // Keep the decoder's search bounded on mobile and when running both workers.
  const config='/speech/conf/model.conf';
  const settings=v.FS.readFile(config,{encoding:'utf8'})
    .replace(/--max-active=\d+/,'--max-active=2400')
    .replace(/--beam=[.\d]+/,code==='hi'?'--beam=11.5':'--beam=10.0')
    .replace(/--lattice-beam=[.\d]+/,code==='hi'?'--lattice-beam=3.5':'--lattice-beam=2.0');
  v.FS.writeFile(config,settings);
  model=new v.Model('/speech');
  ptr=v._malloc(block*4);
  postMessage({kind:'ready'});
}
function audio({key,samples,finish,cancel}){
  let item=tracks.get(key);
  if(cancel){
    if(item){item.rec.delete();tracks.delete(key)}
    return;
  }
  if(!item){
    const rec=new v.Recognizer(model,16000);
    rec.SetWords(true);
    item={rec,last:'',ticks:0,count:0};
    tracks.set(key,item);
  }
  const {rec}=item;
  if(samples){
    for(let i=0;i<samples.length;i+=block){
      const n=Math.min(block,samples.length-i);
      for(let k=0;k<n;k++)v.HEAPF32[ptr/4+k]=samples[i+k]*32768;
      rec.AcceptWaveform(ptr,n);
    }
    item.ticks+=samples.length;item.count+=samples.length;
    if(!finish&&item.ticks>=1920){
      item.ticks=0;
      const text=JSON.parse(rec.PartialResult()).partial||'';
      // Confirm a stable prefix even if the next word is slow to decode.
      // Send just one confirmation per change to limit work on the main thread.
      if(text&&text!==item.last){item.last=text;item.since=item.count;item.confirmed=false}
      else if(!text||item.confirmed||item.count-item.since<3840)return;
      else item.confirmed=true;
      postMessage({kind:'draft',key,text,seconds:item.count/16000});
    }
  }
  if(finish){
    const result=JSON.parse(rec.FinalResult());
    postMessage({kind:'final',key,text:result.text||'',words:result.result||[]});
    rec.delete();tracks.delete(key);
  }
}
self.onmessage=async({data})=>{
  try{if(data.code)await load(data.code);else audio(data)}
  catch(error){postMessage({kind:'error',message:String(error?.message||error)})}
};
