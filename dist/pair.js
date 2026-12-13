import {phraseNumber} from './phrases.js';
const codes=['en','hi'];
const vocab={
  en:new Set('the is are would can do how where what why when will it could i me my you your please this with we need want good have sorry help tomorrow thank thanks hello like to going from today station time does go find here morning price ticket'.split(' ')),
  hi:new Set('है हैं हैं। मैं मुझे मेरा आप तुम्हारा आपका क्या कैसा कैसी कैसे कब कहाँ कहां क्यों कोई अभी आज कल चाहिए का की को से में को लिए तक पर बहुत नहीं और नमस्ते हाँ हैँ तुम ठीक मेरी कर रहे रहा रही जाना हम जाएगा मदद बोल कितना कितने कितनी सकते शुक्रिया धन्यवाद'.split(' '))
};
export function rank(code,text,words=[]){
  if(!text)return -Infinity;
  const tokens=text.trim().toLowerCase().split(/\s+/u);
  const n=tokens.length;
  const known=tokens.filter(w=>vocab[code].has(w)).length;
  const exact=phraseNumber(text,code)>=0;
  const confidence=words.length?words.reduce((s,w)=>s+(Number(w.conf)||0),0)/words.length:.65;
  const duration=words.reduce((s,w)=>s+Math.max(0,(w.end||0)-(w.start||0)),0);
  const coherence=(code==='hi'?/(?:है|हो|हैं|हूँ|था|थी|चाहिए|करें|कब|दीजिए|दें|होगा)$/u:/^(?:where|what|can|could|how|would|will|do|i|we|you|please|good|thank)\b/i).test(text);
  return confidence+.19*Math.min(1,known/Math.max(2,n*.7))+.04*Math.min(3,known)
    +.04*Math.min(3,duration)+.09*Number(coherence)+(exact?(n===1 ? .18 : .55):0);
}
export function choose(results){
  return Object.values(results).filter(x=>x.text).sort((a,b)=>rank(b.code,b.text,b.words)-rank(a.code,a.text,a.words))[0];
}
export class PairEngine{
  constructor({notice,draft,complete,fail}){
    Object.assign(this,{notice,draft,complete,fail});
    this.workers={};this.open=new Map();this.pending=new Map();
    this.serial=0;this.stopped=false;this.backlog=[];this.progress={};
  }
  async load(){
    const jobs=codes.map(code=>new Promise((resolve,reject)=>{
      const w=new Worker(new URL('./voice/recognize.js',import.meta.url));
      this.workers[code]=w;
      const problem=()=>this.ready?this.fail():reject(Error('The speech pack could not be loaded.'));
      w.onerror=problem;
      w.onmessage=({data:m})=>{
        if(this.stopped)return;
        if(m.kind==='ready'){resolve();return}
        if(m.kind==='error'){problem();return}
        if(m.kind==='loading'){
          this.progress[code]=m.downloaded;
          const mb=Math.round(Object.values(this.progress).reduce((a,b)=>a+b,0)/1048576);
          this.notice(mb>=82?'Starting English and Hindi…':'Loading English and Hindi · '+mb+' MB');
          return;
        }
        const item=this.pending.get(m.key);
        if(!item)return;
        const final=m.kind==='final';
        item.results[code]={code,text:m.text,words:m.words||[],final};
        // An exact multi-word match or a strong complete clause does not need
        // to wait for the slower, less likely decoder.
        const confident=final&&m.text&&((m.words?.length>=2&&phraseNumber(m.text,code)>=0)
          ||(m.words?.length>=4&&rank(code,m.text,m.words)>1.39));
        if(final&&(confident||item.codes.every(lang=>item.results[lang]?.final))){
          item.done=true;
          this.drain();
        }else if(!item.done){
          const best=choose(item.results);
          if(best)this.draft(item,best);
        }
      };
      w.postMessage({code});
    }));
    let timeout;
    try{
      await Promise.race([Promise.all(jobs),new Promise((_,reject)=>timeout=setTimeout(()=>reject(Error('Download timed out.')),160000))]);
    }finally{clearTimeout(timeout)}
    if(this.stopped)return;
    this.ready=true;
    for(const entry of this.backlog)this.feed(...entry);
    this.backlog=[];
  }
  drain(){
    // The two recognizers run concurrently. Commit in the original speaking order.
    for(const [key,item] of this.pending){
      if(!item.done)break;
      this.pending.delete(key);
      this.complete(item,choose(Object.values(item.results).filter(v=>v.final)));
    }
  }
  feed(frame,lock='auto'){
    if(this.stopped)return;
    if(!this.ready){
      // Bound audio buffered during first-use downloads to approximately 20 seconds.
      if(this.backlog.length<130)this.backlog.push([frame,lock]);
      else{
        this.backlog=[];
        this.notice('Still loading. Wait for Listening before speaking.');
      }
      return;
    }
    const {source,samples,finish,start}=frame;
    let item=this.open.get(source);
    if(!item){
      if(this.pending.size>=6){this.notice('Falling behind. Pause or select one speaker.');return}
      item={key:++this.serial,source,start,end:start,codes:codes.includes(lock)?[lock]:codes,results:{}};
      this.pending.set(item.key,item);this.open.set(source,item);
    }
    item.end+=samples.length/16000;
    for(const lang of item.codes)this.workers[lang].postMessage({key:item.key,samples,finish});
    if(finish)this.open.delete(source);
  }
  cancel(source){
    this.backlog=this.backlog.filter(([frame])=>source&&frame.source!==source);
    for(const [key,item] of this.pending){
      if(source&&item.source!==source)continue;
      this.pending.delete(key);
      if(this.open.get(item.source)===item){
        for(const lang of item.codes)this.workers[lang].postMessage({key,cancel:true});
        this.open.delete(item.source);
      }
    }
    this.drain();
  }
  stop(){
    this.stopped=true;this.backlog=[];this.open.clear();this.pending.clear();
    for(const w of Object.values(this.workers))w.terminate();
  }
}
