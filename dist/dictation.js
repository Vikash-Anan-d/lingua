import {SentenceStream,incomplete} from './sentences.js';
// Browser dictation is opt-in. Audio may be processed by the browser provider.
export class Dictation {
  constructor({Recognition,code,englishLocale='en-IN',clock,draft,final,ready,fail,context,pushToTalk=false}){
    Object.assign(this,{Recognition,code,englishLocale,clock,draft,final,ready,fail,context,pushToTalk});
    this.epoch=0;this.retries=0;this.index=0;this.stopped=false;
    this.held=false;this.listening=false;this.releasing=false;
  }
  start(){
    if(this.stopped||this.paused||this.rec||this.finishing||this.pushToTalk&&!this.held)return;
    let rec;
    try{rec=new this.Recognition()}catch{
      this.fail('Couldn’t open browser speech recognition. Turn it off to use on-device recognition.');
      return;
    }
    this.rec=rec;
    const source=this.code;
    this.releasing=false;
    rec.interimResults=true;rec.continuous=true;rec.maxAlternatives=1;
    rec.lang=source==='hi'?'hi-IN':this.englishLocale;
    let finalIndex=0,at,connected=false,partial='';
    const units=new SentenceStream(),epoch=this.epoch;
    const emit=(segment,now)=>{
      this.final(segment,source,at??Math.max(0,now-1.5),now);
      this.index++;at=now;
    };
    this.commit=()=>{
      const segment=units.commit();
      if(segment){emit(segment,this.clock());this.draft(this.index,'',source)}
    };
    const update=(words,final)=>{
      const now=this.clock();
      const run=marks=>{
        if(this.epoch!==epoch||this.stopped)return;
        const {segments,tail}=units.update(words,final,marks);
        for(const segment of segments)emit(segment,now);
        if(final)at=undefined;
        this.draft(this.index,tail,source);
      };
      if(this.context)this.context.submit(()=>source==='en'?words:'',final?null:rec,run);
      else run(null);
    };
    rec.onstart=()=>{
      if(this.rec!==rec)return;
      connected=true;
      if(this.releasing){this.stopRecognition();return}
      this.listening=true;this.ready(source);
    };
    rec.onspeechstart=()=>{at??=this.clock()};
    rec.onresult=event=>{
      if(this.rec!==rec)return;
      this.retries=0;
      const list=event.results;
      // A browser may revise and then finalize more than one result at once.
      // Keep a single cumulative hypothesis while interim result slots settle.
      if(list.length<finalIndex)return;
      const words=[];
      let settled=true;
      for(let i=finalIndex;i<list.length;i++){
        words.push(list[i][0].transcript.trim());
        if(!list[i].isFinal)settled=false;
      }
      clearTimeout(this.settle);
      partial=words.join(' ').trim();
      if(!partial)return;
      // A final dictation slot is a recognition boundary. The sentence may
      // continue into another slot, particularly after a hesitation.
      const count=list.length;
      const accept=()=>{
        finalIndex=count;update(partial,true);partial='';
      };
      if(settled&&(!this.context||source!=='en'||/[?.!]$/.test(partial)))accept();
      else{
        update(partial,false);
        if(settled)this.settle=setTimeout(accept,incomplete(partial)?1350:480);
      }
    };
    rec.onerror=event=>{
      if(this.rec!==rec||event.error==='no-speech'||this.releasing&&event.error==='aborted')return;
      const why={
        'not-allowed':'Microphone access denied. Allow it in the browser to try again.',
        'audio-capture':'The microphone is unavailable. Check other recording apps.',
        'network':'Browser speech recognition could not connect. Turn it off to use on-device recognition.',
        'language-not-supported':'This browser does not support the selected speech language.'
      };
      this.fail(why[event.error]||'Browser speech recognition is unavailable. Turn it off to use on-device recognition.');
    };
    rec.onend=()=>{
      if(this.rec!==rec)return;
      clearTimeout(this.settle);
      if(partial)update(partial,true);
      const released=this.releasing;
      this.rec=null;this.listening=false;this.releasing=false;this.draft(this.index,'',source);
      if(this.finishing){
        const done=this.finishing;this.finishing=null;done();return;
      }
      if(this.pushToTalk&&!this.held)return;
      if((connected||released)&&++this.retries<=5){this.schedule();return}
      this.fail('Browser recognition ended. Try again or turn it off.');
    };
    try{rec.start()}catch{this.fail('Couldn’t start dictation. Try local recognition.')}
  }
  schedule(){
    clearTimeout(this.timer);
    if(!this.stopped&&!this.paused&&!this.finishing&&(!this.pushToTalk||this.held))this.timer=setTimeout(()=>this.start(),180);
  }
  hold(value){
    if(!this.pushToTalk||this.stopped||this.paused||this.held===value)return;
    this.held=value;
    if(value){
      this.retries=0;this.start();
    }else{
      clearTimeout(this.timer);
      this.listening=false;
      if(this.releasing||!this.rec)return;
      this.releasing=true;
      this.stopRecognition();
    }
  }
  finish(done){
    this.held=false;
    clearTimeout(this.timer);
    if(!this.rec){done();return}
    this.finishing=done;
    if(this.releasing)return;
    this.releasing=true;this.listening=false;
    this.stopRecognition();
  }
  stopRecognition(){
    try{this.rec.stop()}catch{
      // Some recognizers reject stop() while permission is pending.
      // onstart will stop the session once the browser has opened the mic.
    }
  }
  interrupt(){
    this.epoch++;this.commit=null;clearTimeout(this.settle);
    this.releasing=false;this.listening=false;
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
  pause(flag){this.paused=flag;if(flag){this.held=false;this.interrupt()}else this.schedule()}
  stop(){this.stopped=true;this.held=false;this.finishing=null;this.interrupt()}
}
