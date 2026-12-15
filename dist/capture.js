import {Segmenter} from './segment.js';
export class Inference {
  constructor(notify){
    this.worker=new Worker(new URL('./whisper.js',import.meta.url),{type:'module'});
    this.worker.onmessage=({data})=>{
      if(data.kind==='progress')notify(data.message);
      else if(data.kind==='partial')this.pending?.partial?.(data);
      else if(data.kind==='failure')this.fail(Error(data.message));
      else if(this.pending){const task=this.pending;this.pending=null;clearTimeout(task.timer);task.resolve(data)}
    };
    this.worker.onerror=()=>this.fail(Error('Speech worker unavailable.'));
  }
  fail(error){
    if(this.pending){clearTimeout(this.pending.timer);this.pending.reject(error);this.pending=null}
  }
  stop(){
    this.fail(new DOMException('Stopped','AbortError'));
    this.worker.terminate();
  }
  request(data,partial){
    if(this.pending)throw Error('Speech engine is busy.');
    return new Promise((resolve,reject)=>{
      this.pending={resolve,reject,partial,timer:setTimeout(()=>this.fail(Error('Speech engine timed out.')),data.kind==='load'?180000:75000)};
      this.worker.postMessage(data,data.samples?[data.samples.buffer]:[]);
    });
  }
}
export class Capture {
  constructor({clock,chunk,level,end,feed,enhanced,pushToTalk=false}){
    Object.assign(this,{clock,chunk,level,end,feed,enhanced,pushToTalk});
    this.nodes=[];this.streams=[];this.stopped=false;this.paused=false;
    this.held=false;
  }
  track(stream,source){
    if(!stream.getAudioTracks().length||this.stopped){
      for(const t of stream.getTracks())t.stop();
      if(this.stopped)throw new DOMException('Stopped','AbortError');
      throw Error('Audio wasn’t shared. Choose a tab or screen and enable Share audio.');
    }
    this.streams.push({stream,source});
    if(this.pushToTalk&&source==='mic')for(const t of stream.getAudioTracks())t.enabled=false;
    for(const t of stream.getTracks())t.addEventListener('ended',()=>{if(!this.stopped)this.end('Audio sharing ended.')});
  }
  async start(shared,includeMic){
    const md=navigator.mediaDevices;
    if(!globalThis.AudioContext||!globalThis.AudioWorkletNode)throw Error('Live audio needs a browser with AudioWorklet support. Try current desktop Chrome.');
    if(shared&&!md?.getDisplayMedia)throw Error('This browser can’t share tab audio. Try desktop Chrome or choose Microphone.');
    if((!shared||includeMic)&&!md?.getUserMedia)throw Error('This browser can’t access a microphone. Try opening Lingua directly in Chrome.');
    this.ctx=new AudioContext();
    const running=this.ctx.resume().catch(()=>{});
    if(shared){
      const stream=await md.getDisplayMedia({video:{frameRate:1},audio:{suppressLocalAudioPlayback:false},systemAudio:'include',selfBrowserSurface:'exclude'});
      this.track(stream,'screen');
    }
    if(!shared||includeMic){
      const stream=await md.getUserMedia({audio:{channelCount:1,noiseSuppression:true,echoCancellation:true,autoGainControl:true},video:false});
      this.track(stream,'mic');
    }
    if(this.stopped)return;
    await running;
    if(this.stopped)return;
    await this.connect();
  }
  async connect(){
    await this.ctx.audioWorklet.addModule(new URL('./audio-worklet.js',import.meta.url));
    if(this.stopped)return;
    for(const {stream,source} of this.streams){
      // Only the audio stream enters Web Audio. The video track is never read or displayed.
      const src=this.ctx.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
      const node=new AudioWorkletNode(this.ctx,'lingua-mono',{channelCount:1,channelCountMode:'explicit'});
      const segment=new Segmenter(t=>this.chunk({...t,source}),this.feed?(t=>this.feed({...t,source})):null,()=>this.enhanced?.(source));
      node.port.onmessage=({data})=>{
        if(this.stopped||this.paused||source==='mic'&&this.pushToTalk&&!this.held)return;
        this.level(segment.push(data,this.clock()));
      };
      const silent=this.ctx.createGain();silent.gain.value=0;
      src.connect(node).connect(silent).connect(this.ctx.destination);
      this.nodes.push({src,node,silent,segment,source});
      if(source==='screen')this.system=stream.getVideoTracks()[0]?.getSettings().displaySurface!=='browser';
    }
    this.ctx.onstatechange=()=>{if(['suspended','interrupted'].includes(this.ctx.state)&&!this.stopped&&!this.paused)this.end('Audio was interrupted. Return to this tab and start again.')};
  }
  pause(value){
    this.paused=value;
    this.held=false;
    for(const n of this.nodes)n.segment.reset();
    for(const {stream,source} of this.streams)for(const t of stream.getAudioTracks())t.enabled=!value&&!(source==='mic'&&this.pushToTalk);
    if(!value)this.ctx?.resume().catch(()=>{});
  }
  hold(value){
    if(!this.pushToTalk||this.stopped||this.paused||this.held===value)return;
    this.held=value;
    for(const {stream,source} of this.streams){
      if(source==='mic')for(const t of stream.getAudioTracks())t.enabled=value;
    }
    if(!value)for(const entry of this.nodes){
      if(entry.source==='mic')entry.segment.flush(this.clock(),'release');
    }
  }
  stop(){
    if(this.stopped)return;
    this.stopped=true;
    for(const {stream} of this.streams)for(const t of stream.getTracks())t.stop();
    for(const {src,node,silent} of this.nodes){src.disconnect();node.port.onmessage=null;node.disconnect();silent.disconnect()}
    this.ctx?.close().catch(()=>{});
  }
}
