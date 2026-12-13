import {SentenceStream} from './sentences.js';
// Browser dictation is opt-in. Audio may be processed by the browser provider.
export class Dictation {
  constructor({Recognition,code,englishLocale='en-IN',clock,draft,final,ready,fail}){
    Object.assign(this,{Recognition,code,englishLocale,clock,draft,final,ready,fail});
    this.retries=0;this.index=0;this.stopped=false;
  }
  start(){
    if(this.stopped||this.paused||this.rec)return;
    const rec=this.rec=new this.Recognition(),source=this.code;
    rec.interimResults=true;rec.continuous=true;rec.maxAlternatives=1;
    rec.lang=source==='hi'?'hi-IN':this.englishLocale;
    let finalIndex=0,at,connected=false,partial='';
    const units=new SentenceStream();
    const update=(words,final)=>{
      const now=this.clock();
      const {segments,tail}=final?units.accept(words):units.update(words);
      for(const segment of segments){
        this.final(segment,source,at??Math.max(0,now-1.5),now);
        this.index++;at=now;
      }
      if(final)at=undefined;
      this.draft(this.index,tail,source);
    };
    rec.onstart=()=>{if(this.rec===rec){connected=true;this.ready(source)}};
    rec.onspeechstart=()=>{at??=this.clock()};
    rec.onresult=event=>{
      if(this.rec!==rec)return;
      this.retries=0;
      const list=event.results;
      // A browser may revise and then finalize more than one result at once.
      // Keep a single cumulative hypothesis while interim result slots settle.
      if(list.length<finalIndex)return;
      while(finalIndex<list.length&&list[finalIndex].isFinal){
        update(list[finalIndex][0].transcript.trim(),true);
        finalIndex++;
      }
      const words=[];
      for(let i=finalIndex;i<list.length;i++)words.push(list[i][0].transcript.trim());
      partial=words.join(' ').trim();
      if(partial)update(partial,false);
    };
    rec.onerror=event=>{
      if(this.rec!==rec||event.error==='no-speech')return;
      const why={
        'not-allowed':'Microphone access denied. Allow it in the browser to try again.',
        'audio-capture':'The microphone is unavailable. Check other recording apps.',
        'network':'Browser dictation could not connect. Turn off Fast mic to use local recognition.',
        'language-not-supported':'This browser lacks that voice language. Turn off Fast mic.'
      };
      this.fail(why[event.error]||'Browser dictation is unavailable. Turn off Fast mic for local recognition.');
    };
    rec.onend=()=>{
      if(this.rec!==rec)return;
      if(partial)update(partial,true);
      this.rec=null;this.draft(this.index,'',source);
      if(!connected||++this.retries>5){this.fail('Dictation ended. Start again or turn off Fast mic.');return}
      this.schedule();
    };
    try{rec.start()}catch{this.fail('Couldn’t start dictation. Try local recognition.')}
  }
  schedule(){
    clearTimeout(this.timer);
    if(!this.stopped&&!this.paused)this.timer=setTimeout(()=>this.start(),180);
  }
  interrupt(){
    clearTimeout(this.timer);
    const rec=this.rec;
    this.rec=null;
    try{rec?.abort()}catch{}
    this.draft(++this.index,'',this.code);
  }
  change(code){
    if(code===this.code)return;
    this.interrupt();this.code=code;this.retries=0;this.schedule();
  }
  pause(flag){this.paused=flag;if(flag)this.interrupt();else this.schedule()}
  stop(){this.stopped=true;this.interrupt()}
}
