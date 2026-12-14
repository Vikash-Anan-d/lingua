// A 16 kHz, 20 ms stream. Retain short pauses and pre-roll to avoid clipping consonants.
export class Segmenter{
  constructor(emit){this.emit=emit;this.reset()}
  reset(){this.pre=[];this.audio=[];this.quiet=0;this.voiced=0;this.floor=.001;this.hot=0}
  push(samples,now){
    let energy=0;
    for(const s of samples)energy+=s*s;
    const rms=Math.sqrt(energy/samples.length);
    const loud=rms>Math.max(.004,Math.min(.028,this.floor*3.1));
    if(!this.audio.length){
      if(!loud)this.floor=.97*this.floor+.03*rms;
      this.pre.push(samples);if(this.pre.length>14)this.pre.shift();
      this.hot=loud?this.hot+1:0;
      if(this.hot>=2){
        this.audio=this.pre;this.pre=[];
        this.start=Math.max(0,now-this.audio.length*.02);this.voiced=2;
      }
    }else{
      this.audio.push(samples);
      if(loud){this.voiced++;this.quiet=0}else this.quiet++;
      if(this.quiet>=31||this.audio.length>=430)this.flush(now);
    }
    return rms;
  }
  flush(now){
    if(this.voiced>=12){
      const output=new Float32Array(this.audio.length*320);
      this.audio.forEach((a,i)=>output.set(a,i*320));
      this.emit({samples:output,start:this.start,end:Math.max(this.start+.3,now-this.quiet*.02)});
    }
    this.reset();
  }
}
