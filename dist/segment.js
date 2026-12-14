// One 20 ms mono frame at 16 kHz. Prefer word gaps to cutting continuous speech.
export class Segmenter {
  constructor(emit,feed,enhanced=()=>false){this.enhanced=enhanced;this.emit=emit;this.feed=feed;this.reset()}
  reset(){
    this.pre=[];this.audio=[];this.quiet=0;this.voiced=0;this.hot=0;
    this.checkpoints=0;this.floor=.00055;this.peak=0;this.sent=0;
  }
  push(samples,now){
    let energy=0;
    for(const v of samples)energy+=v*v;
    const rms=Math.sqrt(energy/samples.length);
    const noise=Math.min(.019,this.floor*2.8);
    const loud=rms>Math.max(.00145,noise,Math.min(.009,this.peak*.042));
    if(!this.audio.length){
      if(!loud)this.floor=.96*this.floor+.04*rms;
      this.pre.push(samples);if(this.pre.length>12)this.pre.shift();
      this.hot=loud?this.hot+1:0;
      if(this.hot>=2){
        this.audio=this.pre;this.pre=[];
        this.start=Math.max(0,now-this.audio.length*.02);this.voiced=2;this.peak=rms;
      }
    }else{
      this.peak=Math.max(this.peak*.984,rms);
      this.audio.push(samples);
      if(loud){this.voiced++;this.quiet=0}else this.quiet++;
      const n=this.audio.length;
      if(this.feed&&this.voiced>=9&&n-this.sent>=6&&this.quiet<4)this.send(n,false);
      // Streaming recognition keeps the acoustic context while stable text
      // is translated. Prefer an actual gap over chopping at a fixed interval.
      if(this.feed){
        // A breath inside a clause is not an end of turn. A long decoder
        // window is recycled separately and its unfinished tail is preserved.
        const enhanced=this.enhanced();
        if(enhanced&&this.voiced>=9&&this.quiet===10){
          this.send(n-4,false,'checkpoint');
        }
        // Give a hesitant start more room. Once several seconds have
        // accumulated, favour a natural word gap over another full pass.
        if(enhanced&&this.quiet===18){
          this.checkpoints++;
          if(this.voiced>=9)this.send(n-12,false,'gap');
        }
        let pause=36;
        if(enhanced){
          if(n<85)pause=22;
          else if(n>=275)pause=21;
          else if(this.checkpoints<=1)pause=31;
        }
        if(this.quiet>=pause)this.flush(now,'pause');
        else if(n>=1000||(n>=600&&this.quiet>=12))this.flush(now,'window');
      }else if(this.quiet>=19||(n>=119&&this.quiet>=8)||n>=210)this.flush(now);
    }
    return rms;
  }
  send(until,finish,reason){
    const samples=new Float32Array(Math.max(0,until-this.sent)*320);
    for(let i=this.sent;i<until;i++)samples.set(this.audio[i],(i-this.sent)*320);
    this.sent=until;
    this.feed({samples,start:this.start,finish,reason,checkpoint:reason==='checkpoint'});
  }
  flush(now,reason='switch'){
    if(this.voiced>=9){
      if(this.feed){
        this.send(this.audio.length-Math.max(0,this.quiet-6),true,reason);
        this.reset();return;
      }
      const output=new Float32Array(this.audio.length*320);
      this.audio.forEach((a,i)=>output.set(a,i*320));
      this.emit({samples:output,start:this.start,end:Math.max(this.start+.25,now-this.quiet*.02)});
    }
    this.reset();
  }
}
