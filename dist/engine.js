import {lookup} from './phrases.js';

export const MAX = 2000;
export function phrasebook(text,from,to){
  const hit=lookup(text,from,to);
  if(hit) return hit;
  const parts=text.trim().split(/(?<=[.!?।。！？؟])\s+|\n+/u);
  if(parts.length<2) return '';
  const values=parts.map(s=>lookup(s,from,to));
  return values.every(Boolean) ? values.join(' ') : '';
}

// MyMemory accepts 500 UTF-8 bytes per segment, not 500 characters.
export function segments(text,limit=480){
  const encoder=new TextEncoder();
  const len=t=>encoder.encode(t).length;
  const chunks=[];
  let remaining=text.trim();
  while(remaining){
    if(len(remaining)<=limit){chunks.push(remaining);break}
    let cut=0, sentence=0, word=0, size=0;
    for(const c of remaining){
      size+=len(c);
      if(size>limit)break;
      cut+=c.length;
      if(/[.?!。！？؟।\n]/u.test(c)) sentence=cut;
      if(/\s/u.test(c)) word=cut;
    }
    if(!cut) throw Error('A character is too large.');
    const end=sentence>=cut*.35?sentence:word||cut;
    chunks.push(remaining.slice(0,end).trim());
    remaining=remaining.slice(end).trimStart();
  }
  return chunks;
}
function decode(t){
  const named={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
  return t.replace(/&(amp|lt|gt|quot|apos|nbsp|#\d{1,7}|#x[\da-f]{1,6});/gi,(raw,key)=>{
    if(key[0]!=='#')return named[key.toLowerCase()]??raw;
    const n=key[1].toLowerCase()==='x'?parseInt(key.slice(2),16):Number(key.slice(1));
    return n>0&&n<=0x10ffff ? String.fromCodePoint(n):raw;
  });
}
// The top translation-memory hit can be for a different sentence, even
// when the same response contains a direct translation of the exact input.
function exactTranslation(data,chunk){
  const matches=Array.isArray(data.matches)?data.matches:[];
  if(!matches.length)return data.responseData.translatedText;
  const canonical=s=>decode(s).normalize('NFC').toLowerCase().trim().replace(/\s+/gu,' ');
  const input=canonical(chunk);
  const exact=matches.filter(m=>typeof m?.segment==='string'&&canonical(m.segment)===input&&
      typeof m.translation==='string'&&m.translation.trim());
  const direct=exact.find(m=>m['created-by']==='MT!'||m.model==='neural'||m.reference==='Machine Translation.');
  if(direct)return direct.translation;
  if(exact.length)return exact[0].translation;
  if(matches.some(m=>typeof m?.segment==='string'))
    throw Error('Only a similar sentence was found. Edit the caption to try again.');
  return data.responseData.translatedText;
}
async function online(text,from,to,signal,report){
  const chunks=segments(text),output=[];
  for (const chunk of chunks){
    signal.throwIfAborted();
    report(chunks.length===1?'Translating…':'Translating part '+(output.length+1)+' of '+chunks.length+'…');
    // Regional English avoids unrelated generic translation-memory hits
    // crowding the direct Hindi translation out of the response.
    const langpair=from==='en'&&to==='hi'?'en-IN|hi-IN':from+'|'+to;
    const params=new URLSearchParams({q:chunk,langpair,mt:'1'});
    let data;
    const deadline=new AbortController();
    const abort=()=>deadline.abort();
    signal.addEventListener('abort',abort,{once:true});
    const timeout=setTimeout(abort,13000);
    try{
      const res=await fetch('https://api.mymemory.translated.net/get?'+params,{signal:deadline.signal,referrerPolicy:'no-referrer',cache:'no-store',credentials:'omit'});
      if(res.status===429)data={responseStatus:429};
      else data=await res.json();
    }catch{
      signal.throwIfAborted();
      throw Error('Couldn’t reach MyMemory. Check your connection or try a quick phrase.');
    }finally{
      clearTimeout(timeout);
      signal.removeEventListener('abort',abort);
    }
    const result=data?.responseData?.translatedText;
    if(data?.quotaFinished===true||Number(data?.responseStatus)===429||/MYMEMORY WARNING|YOU USED ALL AVAILABLE FREE/i.test(result))
      throw Error('MyMemory’s free limit has been reached. Try browser translation or a quick phrase.');
    if(Number(data?.responseStatus)!==200||typeof result!=='string'||!result.trim()||/^(INVALID (SOURCE|TARGET)|QUERY LENGTH LIMIT|NO TRANSLATION FOUND|PLEASE SELECT)/i.test(result))
      throw Error('MyMemory couldn’t translate this text. Try another language pair or a shorter sentence.');
    output.push(decode(exactTranslation(data,chunk).trim()));
  }
  return output.join(['ja','zh'].includes(to)?'':' ');
}
const models=new Map();
export async function browserAvailable(from,to){
  try{
    if(models.has(from+to))return 'available';
    return await globalThis.Translator.availability({sourceLanguage:from,targetLanguage:to});
  }catch{return 'unavailable'}
}
export async function preparePair(from,to,signal,report){
  signal.throwIfAborted();
  const key=from+to;
  if(!models.has(key)){
    report('Preparing browser translation…');
    const model=await globalThis.Translator.create({
      sourceLanguage:from,targetLanguage:to,signal,
      monitor(m){m.addEventListener('downloadprogress',e=>{if(!signal.aborted)report('Preparing language pack · '+Math.round(e.loaded*100)+'%')})}
    });
    if(signal.aborted){model.destroy();signal.throwIfAborted()}
    if(models.has(key))model.destroy();
    else {
      if(models.size>=4){
        const first=models.keys().next().value;
        models.get(first).destroy?.();models.delete(first);
      }
      models.set(key,model);
    }
  }
  return models.get(key);
}
async function local(text,from,to,signal,report){
  const model=await preparePair(from,to,signal,report);
  signal.throwIfAborted();
  report('Translating on this device…');
  const translated=await model.translate(text,{signal});
  if(!translated.trim())throw Error();
  return translated.trim();
}
export async function interpret({text,from,to,allowOnline=true,device=false,signal,report}){
  signal.throwIfAborted();
  if(!text.trim()||text.length>MAX||from===to)throw Error('Check the text and languages.');
  const answer=phrasebook(text,from,to);
  if(answer)return {answer,via:'Phrasebook'};
  const capability=await browserAvailable(from,to);
  signal.throwIfAborted();
  if(capability==='available'||((device||!allowOnline)&&capability!=='unavailable')){
    try{
      return {answer:await local(text,from,to,signal,report),via:'Browser'};
    }catch{
      signal.throwIfAborted();
      if(device||!allowOnline)throw Error('Couldn’t load this language pair. Retry using the Translate button or enable online translation in Settings.');
    }
  }
  if(!allowOnline||device)throw Error('This browser can’t translate that pair on this device. Try a quick phrase or enable online translation in Settings.');
  return {answer:await online(text,from,to,signal,report),via:'MyMemory'};
}
