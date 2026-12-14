import {SentenceStream,incomplete,pauseCompletes} from './sentences.js';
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
  constructor({notice,draft,complete,fail,englishModel="en",line,context,enhanced=false}){
    Object.assign(this,{notice,draft,complete,fail,englishModel,line,context,enhanced});
    this.rest=new Map();
    this.loading={};this.available=new Set();this.awaiting={};
    this.workers={};this.open=new Map();this.pending=new Map();
    this.serial=0;this.stopped=false;this.backlog=[];this.progress={};
  }
  // With a pinned speaker only one decoder loads or consumes microphone audio.
  prepare(channel){
    const code=channel==='accurate'?'en':channel;
    const enhanced=channel==='accurate';
    if(this.loading[channel])return this.loading[channel];
    this.awaiting[channel]=[];
    return this.loading[channel]=new Promise((resolve,reject)=>{
      const w=enhanced?new Worker(new URL('./english/worker.js',import.meta.url),{type:'module'}):new Worker(new URL('./voice/recognize.js',import.meta.url));
      this.workers[channel]=w;
      const problem=()=>this.ready?this.fail():reject(Error('The speech pack could not be loaded.'));
      w.onerror=problem;
      w.onmessage=({data:m})=>{
        if(this.stopped)return;
        if(m.kind==='ready'){
          this.available.add(channel);
          for(const frame of this.awaiting[channel])w.postMessage(frame);
          this.awaiting[channel]=[];
          resolve();
          if(this.ready)this.notice('Listening for speech…');
          return;
        }
        if(m.kind==='error'){problem();return}
        if(m.kind==='loading'){
          this.progress[channel]=m.downloaded;
          const mb=Math.round(Object.values(this.progress).reduce((a,b)=>a+b,0)/1048576);
          const names=Object.keys(this.workers).length>1?'English and Hindi':code==='hi'?'Hindi':'English';
          this.notice('Loading '+names+' · '+mb+' MB');
          return;
        }
        const current=this.pending.get(m.key);
        if(!current||current.done)return;
        if(m.kind==='preview'){
          // Preview tokens never confirm a boundary. An explicit Translate
          // now may still commit the text that is actually on the screen.
          if(current.key!==this.pending.keys().next().value)return;
          if(!current.slicer){current.slicer=new SentenceStream(true);current.draftLang=code}
          const preview=current.slicer.preview(this.join(current,code,m.text));
          if(preview)this.draft(current,{code,text:preview});
          return;
        }
        const run=marks=>this.result(code,m,marks);
        if(!this.context||m.enhanced){run(null);return}
        this.context.submit(()=>code==='en'?this.join(current,code,m.text):'',
          m.kind==='draft'?code+'-'+m.key:null,run);
      };
      w.postMessage({code:code==="en"?this.englishModel:code});
    });
  }
  join(item,code,text){
    const prior=item.prior||this.rest.get(item.source);
    return prior?.code===code?[prior.text,text].filter(Boolean).join(' '):text;
  }
  attach(item,code){
    const prior=this.rest.get(item.source);
    if(!prior)return;
    clearTimeout(prior.timer);this.rest.delete(item.source);
    if(prior.code===code){
      item.prior=prior;
      item.cursor=prior.start;
    }else this.line(prior,{code:prior.code,text:prior.text});
  }
  hold(item,code,text){
    const row={text,code,source:item.source,key:item.key,start:item.cursor??item.start,end:item.end};
    this.rest.set(item.source,row);
    this.draft(item,{code,text});
    // An incomplete clause can bridge separate decoder windows. A true
    // silence eventually releases it even if the speaker never resumes.
    row.timer=setTimeout(()=>{
      if(this.stopped||this.rest.get(item.source)!==row)return;
      if([...this.pending.values()].some(v=>v.source===item.source))return;
      this.rest.delete(item.source);this.line(row,{code,text});this.draft(row,{code,text:''});
    },1450);
  }
  commit(key){
    const item=this.pending.get(key);
    if(item?.slicer){
      const text=item.slicer.commit();
      if(!text)return;
      const code=item.locked=item.draftLang;
      this.attach(item,code);this.emitLines(item,code,[text],item.end);
      this.draft(item,{code,text:''});
      return;
    }
    for(const row of this.rest.values())if(row.key===key){
      clearTimeout(row.timer);this.rest.delete(row.source);
      this.line(row,{code:row.code,text:row.text});this.draft(row,{code:row.code,text:''});
    }
  }
  result(code,m,marks){
    const item=this.pending.get(m.key);
    if(!item)return;
    if(item.done||item.locked&&item.locked!==code)return;
    if(m.enhanced)item.uncertain=m.uncertain;
    const final=m.kind==='final';
    const text=this.join(item,code,m.text);
    item.results[code]={code,text,words:m.words||[],final,marks};
    // An exact multi-word match or a strong complete clause does not need
    // to wait for the slower, less likely decoder.
    const confident=final&&m.text&&((m.words?.length>=2&&phraseNumber(m.text,code)>=0)
      ||(m.words?.length>=4&&rank(code,m.text,m.words)>1.39));
    if(final&&(item.locked||confident||item.codes.every(lang=>item.results[lang]?.final))){
      item.done=true;
      this.drain();
    }else if(!item.done){
      const best=choose(item.results);
      if(best){
        const isFirst=this.pending.keys().next().value===item.key;
        if(!this.line||!isFirst||best.final){
          if(!item.locked)this.draft(item,best);
          return;
        }
        // Another decoder's update cannot confirm this language's words.
        if(best.code!==code&&item.draftLang===best.code)return;
        if(item.draftLang!==best.code){
          item.draftLang=best.code;item.slicer=new SentenceStream(item.enhanced);
        }
        let {segments,tail}=item.slicer.update(best.text,false,best.marks);
        if(m.enhanced&&item.gaps?.has(Math.round(m.seconds*16000))&&item.gaps.size===1&&m.confidence>=.60&&pauseCompletes(tail)){
          segments.push(item.slicer.commit());tail='';
        }
        if(segments.length){
          this.attach(item,best.code);
          item.locked=best.code;
          const now=Math.min(item.end,item.start+(m.seconds??(item.end-item.start)));
          this.emitLines(item,best.code,segments,now);
          // Keep the chosen language for the rest of this same utterance.
          // The other worker still receives the final release message.
        }
        this.draft(item,{...best,text:tail});
      }
    }
  }
  async load(lock='auto'){
    const jobs=(codes.includes(lock)?[lock]:codes).map(code=>this.prepare(lock==='en'&&this.enhanced?'accurate':code));
    let timeout;
    try{
      await Promise.race([Promise.all(jobs),new Promise((_,reject)=>timeout=setTimeout(()=>reject(Error('Download timed out.')),160000))]);
    }finally{clearTimeout(timeout)}
    if(this.stopped)return;
    this.ready=true;
    for(const entry of this.backlog)this.feed(...entry);
    this.backlog=[];
  }
  emitLines(item,code,segments,until){
    let from=item.cursor??item.start;
    let remaining=segments.reduce((n,x)=>n+x.length,0);
    for(const text of segments){
      const end=from+Math.max(0,until-from)*text.length/remaining;
      this.line({start:from,end,source:item.source,key:item.key},{code,text,uncertain:item.uncertain});
      remaining-=text.length;
      item.cursor=from=end;
    }
  }
  send(channel,frame){
    if(this.available.has(channel)){this.workers[channel].postMessage(frame);return}
    if(!this.loading[channel])this.prepare(channel).catch(()=>{if(!this.stopped)this.fail()});
    this.awaiting[channel].push(frame);
  }
  drain(){
    // The two recognizers run concurrently. Commit in the original speaking order.
    for(const [key,item] of this.pending){
      if(!item.done)break;
      this.pending.delete(key);
      const best=item.locked?item.results[item.locked]:choose(Object.values(item.results).filter(v=>v.final));
      if(best&&this.line){
        const decoder=item.draftLang===best.code?item.slicer:new SentenceStream(item.enhanced);
        this.attach(item,best.code);
        const hold=item.reason==='window'||item.reason==='pause'&&best.code==='en'&&
          incomplete(item.enhanced?best.text.replace(/[.,!?]+$/u,''):best.text);
        const {segments,tail}=decoder.update(best.text,true,best.marks,hold);
        const end=tail&&best.text?item.end-(item.end-item.start)*tail.length/best.text.length:item.end;
        this.emitLines(item,best.code,segments,end);
        this.complete(item,best);
        if(tail)this.hold(item,best.code,tail);
      }else this.complete(item,best);
    }
    if(!this.pending.size&&this.finishing){
      const done=this.finishing;
      this.finishing=null;
      for(const row of this.rest.values())this.commit(row.key);
      done();
    }
  }
  finish(done){
    this.finishing=done;
    this.drain();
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
      if(this.pending.size>=12){this.notice('Falling behind. Pause or select one speaker.');return}
      item={key:++this.serial,source,start,end:start,enhanced:lock==='en'&&this.enhanced,codes:codes.includes(lock)?[lock]:codes,results:{}};
      this.pending.set(item.key,item);this.open.set(source,item);
    }
    item.end+=samples.length/16000;
    if(frame.reason==='gap'&&item.enhanced){
      (item.gaps??=new Set()).add(Math.round((item.end-item.start)*16000));
      return;
    }
    if(finish)item.reason=frame.reason;
    for(const lang of item.codes)this.send(item.enhanced?'accurate':lang,{key:item.key,source,start,samples,finish,checkpoint:frame.checkpoint});
    if(finish)this.open.delete(source);
  }
  cancel(source){
    this.workers.accurate?.postMessage({clear:true});
    for(const [id,row] of this.rest)if(!source||id===source){
      clearTimeout(row.timer);this.rest.delete(id);
    }
    this.backlog=this.backlog.filter(([frame])=>source&&frame.source!==source);
    for(const [key,item] of this.pending){
      if(source&&item.source!==source)continue;
      this.pending.delete(key);
      if(item.enhanced&&this.open.get(item.source)!==item)this.send('accurate',{key,cancel:true});
      if(this.open.get(item.source)===item){
        for(const lang of item.codes)this.send(item.enhanced?'accurate':lang,{key,cancel:true});
        this.open.delete(item.source);
      }
    }
    this.drain();
  }
  stop(){
    for(const row of this.rest.values())clearTimeout(row.timer);
    this.rest.clear();
    this.finishing=null;this.stopped=true;this.backlog=[];this.awaiting={};this.open.clear();this.pending.clear();
    for(const w of Object.values(this.workers))w.terminate();
  }
}
