// Speech engines repeatedly revise the same running transcript. Translate
// completed units only, and keep the unstable rightmost words for the next one.
const clean=word=>word.toLowerCase().replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu,'').replaceAll('’',"'");
const title=/^(?:mr|mrs|ms|dr|prof|sr|jr|st|vs|e\.g|i\.e|[a-z]|(?:[a-z]\.)+[a-z])\.$/i;
const weakEnd=new Set('i we he she they my your his her the their its our an a this that to on from about into or of at for in by with and as because if when why where what which how who do does did should can could would will shall have has had must not is are was were be being been very just please than more less while want need going might may then but almost too still'.split(' '));
const auxiliary=new Set("is are am was were do did does have has had can could should would will may might need want think know like hope feel plan live work believe expect understand don't didn't can't won't i'm you're we're".split(' '));
const pronoun=new Set("i you we he she they it this that there".split(' '));
const wh=new Set('where when what which why how who'.split(' '));
const second=new Set('but however meanwhile therefore instead then next finally also although anyway actually'.split(' '));
const dependsOn=new Set('whether know think said say sure believe tell asked wonder if thought hope wish guess mean assume realize realise understand remember see heard feel glad imagine because since before after whenever as like that explained told'.split(' '));
const greeting=/^(?:good (?:morning|afternoon|evening|night)|thank you(?: very much)?|thanks|hello(?: everyone)?|hi everyone|nice to meet you|how are you(?: today)?|how much is this|what is your name|where is the station|can you help me|i understand|i don't understand|i am fine)$/i;
function endsSentence(s){
  const token=s.replace(/[\]}"'’”)]*$/u,'');
  return /[?!.।。！？؟]$/u.test(token)&&!title.test(token);
}
function startOfThought(words,i){
  const a=words[i],b=words[i+1],c=words[i+2];
  return a==='please'&&b||a==='i'&&b==='mean'||a==='wait'&&pronoun.has(b)||
    ['my','your','our'].includes(a)&&auxiliary.has(c)||wh.has(a)&&(auxiliary.has(b)||auxiliary.has(c))||
    pronoun.has(a)&&auxiliary.has(b)||auxiliary.has(a)&&pronoun.has(b)||
    ["i'm","we're","it's","that's","i'll","i've","let's","thanks","hello"].includes(a)||
    a==='thank'&&b==='you'||a==='good'&&['morning','evening','afternoon','night'].includes(b);
}
function boundary(raw,words,stable,final){
  const n=raw.length;
  for(let i=1;i<=n;i++){
    const prev=raw[i-1],a=words[i-1],b=words[i];
    if(endsSentence(prev))return i;
    if(i>stable||i===n)continue;
    if((i>=2&&/[;:]$/.test(prev))||(i>=5&&/,$/.test(prev)))return i;
    if(i>=2&&['है','हैं','हूँ','था','थी','होगा','चाहिए','हो','करें'].includes(a)&&!['कि','तो','जो'].includes(b))return i;
    if(b&&startOfThought(words,i)){
      if(greeting.test(words.slice(0,i).join(' ')))return i;
      if(i>=3&&(!weakEnd.has(a)||a==='this'&&['we','i','you'].includes(b))&&!dependsOn.has(a)&&
         !(['me','us','them','him','you','explain'].includes(a)&&
             (wh.has(b)||dependsOn.has(words[i-2]))))return i;
    }
    if(i>=5&&second.has(b)&&!weakEnd.has(a))return i;
    if(i>=6&&b==='and'&&startOfThought(words,i+1)&&!weakEnd.has(a))return i;
  }
  // A rolling upper bound also works with dictation providers that never
  // return punctuation. Leave two words behind for recognition corrections.
  const safe=Math.min(stable,n-2);
  if(safe>=9&&(!final||n>=15)){
    // Hold an incomplete clause for a few more words. A translation ending
    // in "we" or "than" would lose the connection with the verb that follows.
    const cut=Math.min(12,safe);
    if(!weakEnd.has(words[cut-1])&&!dependsOn.has(words[cut-1]))return cut;
    if(safe<12&&!final)return 0;
    for(let i=cut-1;i>=7;i--)if(!weakEnd.has(words[i-1])&&!dependsOn.has(words[i-1]))return i;
    return cut;
  }
  return final?n:0;
}
function matchOffset(committed,next){
  if(!committed.length)return 0;
  const count=committed.length;
  // A late insertion like "the" in a previously displayed phrase must not
  // replay its last word. Look for a short matching anchor near the boundary.
  for(let width=Math.min(3,count);width>=2;width--){
    for(const delta of [0,-1,1,-2,2,-3,3]){
      const end=count+delta;
      if(end<width||end>next.length)continue;
      if(committed.slice(-width).every((w,i)=>w===next[end-width+i]))return end;
    }
  }
  return Math.min(count,next.length);
}
export class SentenceStream{
  previous=[];committed=[];
  // A browser may finalize only the first of several interim result slots.
  // Rebase already translated words that belong to the still-open slots.
  accept(text){
    const n=text.trim().split(/\s+/u).filter(Boolean).length;
    if(this.committed.length>n){
      this.committed=this.committed.slice(n);
      this.previous=this.previous.slice(n);
      return {segments:[],tail:''};
    }
    return this.update(text,true);
  }
  update(text,final=false){
    const all=text.trim().split(/\s+/u).filter(Boolean);
    const keys=all.map(clean);
    let stable=0;
    while(stable<Math.min(keys.length,this.previous.length)&&keys[stable]===this.previous[stable])stable++;
    this.previous=keys;
    let pos=matchOffset(this.committed,keys);
    const segments=[];
    while(pos<all.length){
      const n=boundary(all.slice(pos),keys.slice(pos),final?keys.length-pos:Math.max(0,stable-pos),final);
      if(!n)break;
      const phrase=all.slice(pos,pos+n).join(' ');
      pos+=n;
      if(/[\p{L}\p{N}]/u.test(phrase))segments.push(phrase);
      this.committed=keys.slice(0,pos);
    }
    const tail=all.slice(pos).join(' ');
    if(final){this.previous=[];this.committed=[]}
    return {segments,tail};
  }
}
