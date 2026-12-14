// Keep one decoder per worker. Supersede speculative passes, never a final
// window. Capture and translation run independently of this queue.
import {loadEnglish} from './decode.js';
const tracks=new Map(),history=new Map();
let decode,active=false;
async function pump(){
  if(active||!decode)return;
  active=true;
  try{
    for(;;){
      const work=[...tracks.values()].filter(v=>v.due);
      const item=work.find(v=>v.finish)||work[0];
      if(!item)return;
      const {key,n}=item;
      item.due=false;item.scheduled=n;
      const cancelled=()=>!tracks.has(key)||(item.finish&&item.n>n);
      if(n!==item.decoded){
        const audio=new Float32Array(n);
        let i=0;
        for(const block of item.parts){audio.set(block,i);i+=block.length}
        const prior=history.get(item.source);
        const recent=prior&&item.start-prior.end<9;
        const prompt=recent&&(prior.turns>1||prior.question)?prior.ids:[];
        const partial=text=>{
          if(!cancelled()&&text&&!text.includes('�'))postMessage({key,kind:'preview',text,enhanced:true});
        };
        const output=await decode(audio,{cancelled,partial,prompt});
        if(!output||cancelled())continue;
        item.output=output;item.decoded=n;
      }
      const {text,confidence}=item.output;
      const final=item.finish&&item.n===n;
      // Suppress standalone non-speech tags, never silently replace words.
      const clean=/^(?:\[.*?\]|\(.*?\)|[\W_]+)$/u.test(text)?'':text;
      if(clean||final)postMessage({key,kind:final?'final':'draft',text:clean,
        enhanced:true,confidence,uncertain:item.output.uncertain,seconds:n/16000,words:[]});
      if(final){
        const prior=history.get(item.source);
        if(clean&&confidence>.42){
          const previous=prior&&item.start-prior.end<9?prior:null;
          const ids=[...(previous?.ids||[]),...item.output.ids].slice(-32);
          history.set(item.source,{ids,turns:(previous?.turns||0)+1,end:item.start+n/16000,question:/[?]$/.test(clean)});
        }
        tracks.delete(key);
      }
    }
  }finally{active=false}
}
self.onmessage=async({data:m})=>{
  try{
    if(m.code){
      let downloaded=0;
      decode=await loadEnglish(size=>postMessage({kind:'loading',downloaded:downloaded+=size}));
      postMessage({kind:'ready'});return;
    }
    if(m.clear){history.clear();return}
    if(m.cancel){tracks.delete(m.key);return}
    let t=tracks.get(m.key);
    if(!t){
      t={key:m.key,source:m.source,start:m.start,parts:[],n:0,scheduled:0,decoded:-1};
      tracks.set(m.key,t);
    }
    t.parts.push(m.samples);t.n+=m.samples.length;
    t.finish=m.finish;
    const advance=(t.n-t.scheduled)/16000;
    // On a likely pause, start decoding before the silence threshold.
    // If speech resumes the same samples remain part of the running window.
    if(t.finish||m.checkpoint||advance>=(t.scheduled?3.05:3.45)){
      t.due=true;t.scheduled=t.n;
      await pump();
    }
  }catch(e){postMessage({kind:'error',message:String(e?.message||e)})}
};
