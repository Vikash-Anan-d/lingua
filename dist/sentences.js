// Speech engines repeatedly revise the same running transcript. Translate
// completed units only, and keep the unstable rightmost words for the next one.
const clean=word=>word.toLowerCase().replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu,'').replaceAll('’',"'");
const title=/^(?:mr|mrs|ms|dr|prof|sr|jr|st|vs|e\.g|i\.e|[a-z]|(?:[a-z]\.)+[a-z])\.$/i;
const weakEnd=new Set('i we he she they my your his her the their its our an a this that to on from about into or of at for in by with and as because if when why where what which how who do does did should can could would will shall have has had must not is are was were be being been very just please than more less while want need going might may then but almost too still'.split(' '));
const auxiliary=new Set("is are am was were do did does have has had can could should would will may might need want think know like hope feel plan live work believe expect understand don't didn't can't won't i'm you're we're".split(' '));
const pronoun=new Set("i you we he she they it this that there".split(' '));
const wh=new Set('where when what which why how who'.split(' '));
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
const subordinate=new Set('if unless while when although because whether until after before since whenever once'.split(' '));
const continuing=new Set('and or but so because if unless until who whose whom which that than because as while although even though except including with without before after for nor'.split(' '));
const transitive=new Set('buy book get bring take give find order lend pay sell check send meet visit drive catch make need rent return carry complete change share show finish borrow ask tell see give choose collect prepare call pick confirm reserve receive explain'.split(' '));
const determiner=new Set('a an the my our your this these those his her their some any one two more another'.split(' '));
const unfinished=new Set('a an the to of in for from on with at into by because unless if when while until and but or that my our their your about going want need trying would can could should will please include includes including between regarding during'.split(' '));
export function incomplete(text){
  const tokens=text.trim().split(/\s+/u);
  if(endsSentence(tokens.at(-1)))return false;
  const words=tokens.map(clean);
  return unfinished.has(words.at(-1))||words.at(-2)==='to'&&transitive.has(words.at(-1))||subordinate.has(words[0])&&words.length<8&&
    !['will','can','do','did','is','should','would','does','are'].includes(words[1]);
}
function boundary(raw,words,stable,final,marks){
  const n=raw.length;
  const model=marks?.length===n;
  for(let i=1;i<=n;i++){
    const prev=raw[i-1],a=words[i-1],b=words[i];
    if(endsSentence(prev))return i;
    if(i>stable||i===n||inNumber(a,b))continue;
    if(i>=2&&['है','हैं','हूँ','था','थी','होगा','चाहिए','हो','करें'].includes(a)&&!['कि','तो','जो','और','लेकिन','क्योंकि'].includes(b))return i;
    // The neural head always predicts the end of its input. Require actual
    // words after a proposed stop, including a stable word of lookahead.
    if(n-i<2&&!final)continue;
    const lead=words.slice(0,i).join(' ');
    const known=greeting.test(lead);
    const starts=startOfThought(words,i);
    const evidence=marks?.[i-1];
    const strong=model&&evidence.p>=.74&&(evidence.mark===2||evidence.mark===4);
    const comma=model&&evidence.mark===3;
    // An incomplete transitive verb needs its object. A short-lived
    // misrecognition of the next noun must not finalize the verb alone.
    if(["we're","i'm","you're","they're","he's","she's"].includes(b)&&pronoun.has(words[i+1]))continue;
    if(transitive.has(a)&&(determiner.has(b)||words[i-2]==='to'&&!starts))continue;
    if(['do','does','did','will','would','could','can','should'].includes(words[i-3])&&
       determiner.has(words[i-2])&&!auxiliary.has(a))continue;
    if(known&&starts&&!continuing.has(b)&&(b!=='where'||a!=='me'))return i;
    if(i<3||continuing.has(b)||weakEnd.has(a)&&a!=='this'||dependsOn.has(a))continue;
    if(['me','us','them','him','you','explain'].includes(a)&&(wh.has(b)||dependsOn.has(words[i-2])))continue;
    if(wh.has(b)&&['know','see','check','find out','tell me','understand','show me','let me know','ask you'].some(end=>lead.endsWith(' '+end)))continue;
    if(subordinate.has(words[0])&&!auxiliary.has(words[1])&&!strong)continue;
    if(model){
      // Allow the decoder to revise the first words of the new sentence.
      if(!final&&(stable-i<2||(!starts&&n-i<4)))continue;
      if(strong)return i;
      // A comma alone is not a sentence. Only allow independent restarts.
      if(comma&&starts&&!subordinate.has(b)&&!['there','that','it'].includes(b))return i;
    }else if(starts&&!subordinate.has(b)&&!['that','there'].includes(b)){
      if(i>=4||pronoun.has(b)||wh.has(b))return i;
    }
  }
  // No fixed word-count boundary. A long sentence may need its last words
  // to resolve the meaning of the first few words.
  return final?n:0;
}
// A rolling ASR pass often puts a period at the end of *whatever audio
// it received*. Only an interior break or an actual pause may close a turn.
const reply=/^(?:(?:yes|yeah|yep|no|nope|okay|ok|alright|all right|sure|fine|perfect|absolutely|certainly|definitely|great|right|correct|thanks|thank you|hello|hi|no problem|of course|very good|got it|sounds good|well done|i see|i understand)(?: |$))+$/i;
const timeUnit=/^(?:a\.?m|p\.?m|january|february|march|april|may|june|july|august|september|october|november|december|hundred|thousand|million|billion|rupees|dollars|percent|minutes|hours|seconds|years|months|weeks|days)$/i;
const number=/^(?:\d[\d,.]*(?:st|nd|rd|th)?|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)$/i;
function inNumber(a,b){
  return number.test(a)&&(number.test(b)||timeUnit.test(b))||timeUnit.test(a)&&number.test(b);
}
function spokenBoundary(raw,words,stable,final,hold){
  const n=raw.length;
  for(let i=1;i<n;i++){
    const a=words[i-1],b=words[i],next=words[i+1];
    const lead=words.slice(0,i).join(' ');
    if(inNumber(a,b)||!a||!b)continue;
    const isReply=i<=6&&reply.test(lead);
    const punctuation=endsSentence(raw[i-1]);
    const afterLink=['and','so','but','now','then'].includes(b)&&next;
    const fresh=startOfThought(words,afterLink?i+1:i)||wh.has(afterLink?next:b);
    if(isReply&&reply.test(lead+' '+b))continue;
    if(i===1&&['yes','no','yeah','nope','yep'].includes(a)&&!punctuation&&pronoun.has(b))continue;
    if(isReply&&fresh&&(afterLink||/[,?!.]/.test(raw[i-1])||i>=2)&&
       !['you','this','that','it'].includes(b)&&(final||i<=stable||n-i>=3))return i;
    if(unfinished.has(a)||dependsOn.has(a)&&!punctuation||transitive.has(a)&&determiner.has(b))continue;
    if(/^(?:[ap]\.m|[ap]m)$/i.test(a)&&fresh&&i>=2)return i;
    if(punctuation&&(!continuing.has(b)||afterLink&&fresh||/[?]$/.test(raw[i-1]))&&
       (final||i<=stable||n-i>=2))return i;
    if(i<3||!fresh||weakEnd.has(a)||continuing.has(b)||['that','it','there'].includes(b))continue;
    if(!punctuation&&['know','wonder','check','ask','asked','asking','remember','sure','said','tell','told','understand'].includes(a))continue;
    if(subordinate.has(words[0])&&!auxiliary.has(words[1]))continue;
    if(wh.has(b)&&['me','us','him','her','them','you','check','explain','show'].includes(a))continue;
    if(final||stable>=i){
      if(/[,;:]$/.test(raw[i-1])||i>=5&&n-i>1&&
         (wh.has(b)||auxiliary.has(b)&&pronoun.has(next)||pronoun.has(b)&&auxiliary.has(next)))return i;
    }
  }
  return final&&!hold?n:0;
}
function matchOffset(committed,next){
  if(!committed.length)return 0;
  const count=committed.length;
  // A revised one-word reply can gain a preceding acknowledgment.
  if(count===1&&next[0]!==committed[0]&&reply.test(committed[0])){
    const index=next.indexOf(committed[0]);
    if(index>0&&index<=2&&reply.test(next.slice(0,index).join(' ')))return index+1;
  }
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
export function pauseCompletes(text){
  if(!text||!/[?!.]$/.test(text))return false;
  const plain=text.slice(0,-1).trim();
  const words=plain.split(/\s+/u).map(clean);
  const last=words.at(-1);
  if(incomplete(plain)||weakEnd.has(last)||transitive.has(last)||timeUnit.test(last)||number.test(last))return false;
  if(text.endsWith('?'))return words.length>2;
  if(reply.test(words.join(' ')))return true;
  // A gap after a short subject, a date or a list is insufficient evidence.
  return words.length>=6&&!subordinate.has(words[0])&&
    (pronoun.has(words[0])||['yes','no','yeah','thank','thanks'].includes(words[0]))&&
    !/[,;:]|\b(either|whether|unless|if|until|while|when|because)\b/i.test(plain.replace(/^(?:yes|yeah|no),/i,''));
}

export class SentenceStream{
  constructor(enhanced=false){this.enhanced=enhanced}
  previous=[];committed=[];
  preview(text){
    const all=text.trim().split(/\s+/u).filter(Boolean),keys=all.map(clean);
    const tail=all.slice(matchOffset(this.committed,keys)).join(' ');
    if(tail)this.provisional={tail,keys};
    return tail;
  }
  commit(){
    if(this.provisional){
      const {keys,tail}=this.provisional;
      this.committed=keys;this.provisional=null;this.tail='';
      return tail;
    }
    const text=this.tail;
    if(!text)return '';
    this.committed=this.previous.slice();this.tail='';
    return text;
  }
  update(text,final=false,marks=null,hold=false){
    this.provisional=null;
    const all=text.trim().split(/\s+/u).filter(Boolean);
    const keys=all.map(clean);
    let stable=0;
    while(stable<Math.min(keys.length,this.previous.length)&&keys[stable]===this.previous[stable])stable++;
    this.previous=keys;
    let pos=matchOffset(this.committed,keys);
    const segments=[];
    while(pos<all.length){
      const n=this.enhanced?spokenBoundary(all.slice(pos),keys.slice(pos),Math.max(0,stable-pos),final,hold):boundary(all.slice(pos),keys.slice(pos),final?keys.length-pos:Math.max(0,stable-pos),final&&!hold,marks?.slice(pos));
      if(!n)break;
      const phrase=all.slice(pos,pos+n).join(' ');
      pos+=n;
      if(/[\p{L}\p{N}]/u.test(phrase))segments.push(phrase);
      this.committed=keys.slice(0,pos);
    }
    let tail=all.slice(pos).join(' ');
    if(this.enhanced&&hold)tail=tail.replace(/[.,!?]+$/u,'');
    this.tail=final?'':tail;
    if(final){this.previous=[];this.committed=[]}
    return {segments,tail};
  }
}
