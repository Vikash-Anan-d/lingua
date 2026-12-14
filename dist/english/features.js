// Whisper's 400-point periodic Hann STFT. Factor the DFT into 16 x 25
// to keep the frontend small and avoid an FFT dependency in the worker.
const n=400,hop=160,bins=201,bands=80;
const sin=Float64Array.from({length:n},(_,i)=>-Math.sin(i*Math.PI/200));
const cos=Float64Array.from({length:n},(_,i)=>Math.cos(i*Math.PI/200));
const hann=cos.map(x=>.5-.5*x);
const maxMel=15+27*Math.log(8)/Math.log(6.4);
const hz=Array.from({length:bands+2},(_,i)=>{
  const m=i*maxMel/(bands+1);
  return m<15?m*200/3:1000*Math.pow(6.4,(m-15)/27);
});
const filters=Array.from({length:bands},(_,i)=>{
  const [lo,mid,hi]=hz.slice(i,i+3),channel=[];
  for(let j=0;j<bins;j++){
    const w=Math.min((40*j-lo)/(mid-lo),(hi-40*j)/(hi-mid));
    if(w>0)channel.push([j,2*w/(hi-lo)]);
  }
  return channel;
});
const indexA=Uint16Array.from({length:25*25},(_,i)=>Math.floor(i/25)*(i%25)*16%n);
const indexB=Uint16Array.from({length:bins*16},(_,i)=>Math.floor(i/16)*(i%16)%n);
export function features(signal,frames){
  const re=new Float64Array(n),im=new Float64Array(n),power=new Float64Array(bins);
  const window=new Float64Array(n);
  const data=new Float32Array(frames*bands).fill(-10);
  let max=-10;
  for(let f=0;f<frames&&f*hop<signal.length+200;f++){
    for(let i=0;i<n;i++)window[i]=(signal[Math.abs(f*hop-200+i)]||0)*hann[i];
    for(let k=0;k<25;k++)for(let r=0;r<16;r++){
      let u=0,v=0;
      for(let j=0;j<25;j++){
        const t=indexA[25*k+j],x=window[16*j+r];
        u+=cos[t]*x;v+=sin[t]*x;
      }
      re[k*16+r]=u;im[k*16+r]=v;
    }
    for(let k=0;k<bins;k++){
      let u=0,v=0;
      for(let r=0;r<16;r++){
        const w=16*(k%25)+r,t=indexB[16*k+r],a=cos[t],b=sin[t];
        u+=re[w]*a-im[w]*b;v+=im[w]*a+re[w]*b;
      }
      power[k]=u*u+v*v;
    }
    for(let i=0;i<bands;i++){
      let sum=0;
      for(const [bin,w] of filters[i])sum+=w*power[bin];
      const log=Math.log10(Math.max(1e-10,sum));
      data[i*frames+f]=log;
      max=Math.max(max,log);
    }
  }
  for(let i=0;i<data.length;i++)data[i]=(Math.max(max-8,data[i])+4)/4;
  return data;
}
