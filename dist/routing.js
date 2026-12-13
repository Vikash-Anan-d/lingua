// Hindi is often labelled as Urdu by multilingual speech models. In a
// deliberately restricted Hindi/English session, decode those sounds in Hindi.
export function chooseLanguage(codes,scores,pair){
  if(pair){
    const score=key=>scores[codes.find(([lang])=>lang===key)?.[1]]??-Infinity;
    const en=score('en'),hi=Math.max(score('hi'),score('ur'),score('mr')-.8,score('ne')-.8,score('pa')-.8);
    return {source:hi>=en?'hi':'en',confidence:1/(1+Math.exp(-Math.abs(hi-en)))};
  }
  const [source,idx]=codes.reduce((a,b)=>scores[a[1]]>=scores[b[1]]?a:b);
  return {source,confidence:1/codes.reduce((sum,[,id])=>sum+Math.exp(scores[id]-scores[idx]),0)};
}

export function normalizeSpeech(samples){
  let peak=0;
  for(const v of samples)peak=Math.max(peak,Math.abs(v));
  if(peak>0&&peak<.35){
    const gain=Math.min(14,.35/peak);
    for(let i=0;i<samples.length;i++)samples[i]*=gain;
  }
  return samples;
}
