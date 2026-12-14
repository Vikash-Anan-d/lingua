// Punctuation inference is isolated from both audio capture and speech decoding.
// Serialize model calls, keep only the newest waiting draft for the same input,
// and never drop finalized words.
export class ContextReader{
  constructor(status){
    this.status=status;this.jobs=[];this.serial=0;
  }
  start(){
    if(this.worker||this.closed)return;
    this.status('loading');
    try{
      const w=this.worker=new Worker(new URL('./context/worker.js',import.meta.url),{type:'module'});
      w.onerror=()=>this.fallback();
      w.onmessage=({data})=>{
        if(this.closed||this.worker!==w)return;
        if(data.failed){this.fallback();return}
        if(data.ready){clearTimeout(this.boot);this.ready=true;this.status('ready');return}
        if(this.current?.id!==data.id)return;
        this.complete(data.marks?.length?data.marks:null);
      };
      this.boot=setTimeout(()=>this.fallback(),120000);
    }catch{this.fallback()}
  }
  submit(text,tag,run){
    if(this.closed)return;
    const job={text,tag,run,id:++this.serial};
    if(tag&&this.jobs.at(-1)?.tag===tag)this.jobs.pop();
    this.jobs.push(job);this.next();
  }
  next(){
    if(this.closed||this.current||!this.jobs.length)return;
    const job=this.current=this.jobs.shift();
    const words=job.text();
    if(!this.ready||!words||words.trim().split(/\s+/).length<3){this.complete(null);return}
    this.deadline=setTimeout(()=>this.fallback(),3500);
    try{this.worker.postMessage({id:job.id,text:words})}catch{this.fallback()}
  }
  complete(marks){
    clearTimeout(this.deadline);
    const job=this.current;this.current=null;
    try{job?.run(marks)}finally{this.next()}
  }
  fallback(){
    this.ready=false;clearTimeout(this.boot);
    this.worker?.terminate();this.worker=null;
    if(this.closed)return;
    this.status('fallback');this.complete(null);
  }
  close(){
    this.closed=true;this.jobs=[];this.current=null;
    this.worker?.terminate();clearTimeout(this.deadline);clearTimeout(this.boot);
  }
}
