// Explicit opt-in. Browser dictation can send microphone audio to its provider.
export class Dictation {
  constructor({Recognition,code,clock,draft,final,ready,fail}){
    Object.assign(this,{Recognition,code,clock,draft,final,ready,fail});
    this.retries=0;this.index=0;this.stopped=false;
  }
  start(){
    if(this.stopped||this.hush||this.paused||this.rec)return;
    const rec=this.rec=new this.Recognition(),source=this.code;
    rec.interimResults=true;rec.continuous=true;rec.maxAlternatives=1;
    rec.lang=source==='hi'?'hi-IN':'en-IN';
    let finalIndex=0,at,connected=false;
    rec.onstart=()=>{if(this.rec===rec){connected=true;this.ready(source)}};
    rec.onspeechstart=()=>{at??=this.clock()};
    rec.onresult=event=>{
      if(this.rec!==rec)return;
      this.retries=0;
      const now=this.clock();
      let preview='';
      for(let i=finalIndex;i<event.results.length;i++){
        const result=event.results[i],text=result[0].transcript.trim();
        if(result.isFinal){
          finalIndex=i+1;
          if(text)this.final(text,source,at??Math.max(0,now-1.5),now);
          this.index++;at=undefined;
        }else if(text)preview+=(preview?' ':'')+text;
      }
      this.draft(this.index,preview,source);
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
      this.rec=null;this.draft(this.index,'',source);
      if(!connected||++this.retries>5){this.fail('Dictation ended. Start again or turn off Fast mic.');return}
      this.schedule();
    };
    try{rec.start()}catch{this.fail('Couldn’t start dictation. Try local recognition.')}
  }
  schedule(){
    clearTimeout(this.timer);
    if(!this.stopped&&!this.paused&&!this.hush)this.timer=setTimeout(()=>this.start(),200);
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
  mutePlayback(flag){this.hush=flag;if(flag)this.interrupt();else this.schedule()}
  stop(){this.stopped=true;this.interrupt()}
}
