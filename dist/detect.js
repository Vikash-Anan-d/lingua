import {languages as L,phraseNumber} from './phrases.js';

// Look for exact local phrases first, then inexpensive script clues. Ambiguous
// sentences get a second opinion from the browser's language model if available.
const unique=[
 ['ja',/[ぁ-ゟ゠-ヿ]/u],['ko',/[가-힣ㄱ-ㆎ]/u],['zh',/\p{Script=Han}/u],
 ['bn',/\p{Script=Bengali}/u],['gu',/\p{Script=Gujarati}/u],['kn',/\p{Script=Kannada}/u],
 ['ml',/\p{Script=Malayalam}/u],['ta',/\p{Script=Tamil}/u],['te',/\p{Script=Telugu}/u],
 ['el',/\p{Script=Greek}/u],['th',/\p{Script=Thai}/u],['he',/\p{Script=Hebrew}/u],
 ['uk',/[ґєії]/iu],['ur',/[ٹڈڑںھے]/u]
];
const words={
  hi:'aap kya kaise kaisi hain mein mera mujhe mujhey hai main tum chahiye kahan kal mujko hindi namaste dhanyavad bahut raha hoon ho', 
  en:'the in is it i you your this a an are how would can could will we where what today tomorrow good want to with my name please thanks thank help train time does work that and for me on at from there have do am bus station morning',
  fr:'le la les des une un bonjour je voudrais comment vous êtes merci nous avec est au dans du mon où pour gare bien demain votre fait salut parle suis pas ça va quel quelle heure',
  es:'el la las los un una cómo hola buenos buenas gracias está estoy quiero dónde por favor para de del mañana que tengo necesito es español días muy bien se llama cuánto cuesta qué hora hablo',
  pt:'eu com está você olá muito uma para onde português obrigado obrigada meu quero um não qual são tudo bom dia amanhã',
  it:'io ciao grazie con avete vorrei che di come stai dove sono il per favore una buon giorno buongiorno questa posso',
  de:'ich ein ist im wie die das der den eine mit und bitte danke guten dem von hallo was sie kann bin mein wo geht heute morgen',
  nl:'ik een goed met graag voor hoe gaat naar het niet mijn kan dank vandaag onze jij deze ben',
  tr:'ve ben nasıl nerede bu için teşekkürler merhaba günaydın lütfen bir çok benim nasılsın',
  sv:'jag hej tack hur var är och du det vad heter bra till också',
  cs:'jsem jak dobrý kde je prosím děkuji dobré den máte mám vás',
  id:'saya apa di yang ini untuk dari dengan bisa mana selamat kasih terima halo anda kabar',
  vi:'xin chào bạn tôi là ở đâu cảm ơn có không này muốn bao nhiêu',
  pl:'gdzie proszę dzień dobry dziękuję jak cześć jest się czy bardzo jestem moje',
  mr:'आहे मला मी आहेस माझे कसे तुम्ही तुमचे आहात काय कुठे येईल किती आहे का आणि कोण येथे माझ्या तुमच्या तुम्हाला आम्ही जात आजचा मराठी आहेत नाही होती आपले ही असे',
  ne:'छ म तपाईं मलाई चाहन्छु मेरो छु कहाँ छन् तपाईँ हुन्छ हुन् गर्छ गर्न एउटा यो त्यो छौं तपाईंको हामी छैन कुराकानी चाहिन्छ कहिले कसरी हुन सक्छ जानु तिमी होला के किन हुनुपर्छ कति आजभोलि तपाईंलाई',
  uk:'як це де станція привіт дякую ви мені треба',ur:'آپ کا ہے میں کیا کو ہیں سے اور مجھے کی نہیں'
};
const wordSets=Object.fromEntries(Object.entries(words).map(([k,v])=>[k,new Set(v.split(' '))]));
let detector;
export function clues(text){
  const str=text.trim().normalize('NFC').toLowerCase();
  const hits=Object.keys(L).filter(code=>phraseNumber(str,code)>=0);
  if(hits.length===1)return {code:hits[0],firm:true};
  for(const [code,re] of unique)if(re.test(str))return {code,firm:true};
  if(/[ळ]/u.test(str)&&/\p{Script=Devanagari}/u.test(str))return {code:'mr'};
  if(/(?:न्छ|ँछ|छौ|छु|छिन्|हुन्छ|हरू|हरु|लाई|एको|ेछ|नेछ|नेछौँ)(?:[।?!\s]|$)/u.test(str))return {code:'ne'};
  const tokens=str.match(/[\p{L}\p{M}]+/gu)||[];
  const scores=Object.entries(wordSets).map(([code,v])=>[code,tokens.filter(t=>v.has(t)).length]).sort((a,b)=>b[1]-a[1]);
  const [code,score]=scores[0];
  if(score>scores[1][1]&&score>0)return {code,firm:score>=2&&score-scores[1][1]>=2};
  if(/\p{Script=Devanagari}/u.test(str))return {code:'hi'};
  if(/\p{Script=Cyrillic}/u.test(str))return {code:'ru'};
  if(/\p{Script=Arabic}/u.test(str))return {code:'ar'};
  if(/[¿¡ñ]/u.test(str))return {code:'es'};
  return {code:''};
}
export async function detectText(text,fallback=''){
  const hint=clues(text);
  if(hint.firm)return hint.code;
  try{
    if(globalThis.LanguageDetector){
      detector??=LanguageDetector.create().catch(()=>{detector=null});
      const tool=await detector;
      if(tool){
        const [match]=await tool.detect(text);
        const code=match?.detectedLanguage?.split('-')[0];
        if(match?.confidence>=.5&&L[code])return code;
      }
    }
  }catch{}
  return hint.code||fallback;
}
export function direction(from,home,partner,duplex){
  if(!L[from]||!L[home])return null;
  if(from===home){
    const to=duplex&&L[partner]&&partner!==home?partner:home;
    return {from,to,partner};
  }
  return {from,to:home,partner:from};
}
export function stamp(s,subtitle=false){
  const ms=Math.max(0,Math.round(s*1000)),pad=n=>String(n).padStart(2,'0');
  return (subtitle||s>=3600?pad(Math.floor(ms/3600000))+':':'')+pad(Math.floor(ms/60000)%60)+':'+pad(Math.floor(ms/1000)%60)+(subtitle?','+String(ms%1000).padStart(3,'0'):'');
}
export function formatTranscript(rows,kind='txt'){
  return rows.map((r,i)=>{
    const line=r.answer||r.text;
    if(kind==='srt')return (i+1)+'\n'+stamp(r.start,true)+' --> '+stamp(Math.max(r.start+.35,Math.min(r.end+.4,rows[i+1]?.start??Infinity)),true)+'\n'+line.replace(/\s+/g,' ');
    const source=L[r.from]?.name||'Unknown';
    return '['+stamp(r.start)+'] '+source+' · '+r.text+(r.answer&&r.to!==r.from?'\n'+L[r.to].name+' · '+r.answer:'');
  }).join('\n\n');
}
export function hindiNeedsScriptReview(text){
  return /\p{Letter}/u.test(text)&&!/[\p{Script=Devanagari}\p{Script=Latin}]/u.test(text);
}
