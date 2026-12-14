class MonoPCM extends AudioWorkletProcessor{
  constructor(){
    super();this.phase=0;this.sum=0;this.n=0;this.frame=new Float32Array(320);this.cursor=0;
  }
  process(inputs){
    const channel=inputs[0]?.[0];
    if(!channel)return true;
    for(const v of channel){
      this.phase+=16000;this.n++;this.sum+=v;
      if(this.phase>=sampleRate){
        this.phase-=sampleRate;
        this.frame[this.cursor++]=this.sum/this.n;this.sum=0;this.n=0;
        if(this.cursor===320){
          this.port.postMessage(this.frame,[this.frame.buffer]);
          this.cursor=0;this.frame=new Float32Array(320);
        }
      }
    }
    return true;
  }
}
registerProcessor('lingua-mono',MonoPCM);
