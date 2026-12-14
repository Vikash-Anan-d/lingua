import {languages as L, latinHindi, phraseNumber} from './phrases.js';
import {icon,flag} from './icons.js';
import {interpret,MAX,browserAvailable,phrasebook} from './engine.js';
const $=id=>document.getElementById(id);
const el=(tag,cls='',value='')=>{const node=document.createElement(tag);node.className=cls;node.textContent=value;return node};
function btn(cls,name,title,action){
  const b=el('button',cls);
  if(name)b.innerHTML=icon(name);
  b.title=title;b.setAttribute('aria-label',title);b.onclick=action;return b;
}
document.querySelectorAll('[data-i]').forEach(i=>i.innerHTML=icon(i.dataset.i));
function get(key,fallback){
  try{return JSON.parse(localStorage.getItem('lingua.v1.'+key))??fallback}catch{return fallback}
}
function put(key,value){
  try{localStorage.setItem('lingua.v1.'+key,JSON.stringify(value))}
  catch{toast('Browser storage unavailable. Changes last until you close this page.')}
}
const prefs={allowOnline:true,autoplay:false,rate:1,history:true,...get('prefs',{})};
const recent=()=>get('recent',[]).filter(x=>L[x.from]&&L[x.to]);
let past=prefs.history?recent():[], saved=get('saved',[]).filter(x=>L[x.from]&&L[x.to]);
let pair=get('pair',['en','hi']);
if(!L[pair[0]]||!L[pair[1]]||pair[0]===pair[1])pair=['en','hi'];
let current=null,chat=false,writer=0,turns=[],deck=[0,1,2,3],active=null,recording=null,playing=null,toastTimer;
const dialog=$('modal'),body=$('contents'),input=$('input'),message=$('message');
function toast(text){
  clearTimeout(toastTimer);$('toast').textContent=text;$('toast').hidden=false;
  toastTimer=setTimeout(()=>$('toast').hidden=true,3300);
}
function status(text='',error=false,buttons=[]){
  const bar=$('status');bar.hidden=!text;bar.className=error?'error':'';
  bar.replaceChildren(el('span','',text),...buttons);
}
function action(label,run){
  const b=el('button','',label);b.onclick=run;return b;
}
function openModal(title,cls=''){
  abortMic();stopAudio();$('toast').hidden=true;
  $('modaltitle').textContent=title;dialog.className=cls;body.replaceChildren();
  if(!dialog.open)dialog.showModal();body.scrollTop=0;
}
$('close').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog){
 const r=dialog.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
}};
dialog.addEventListener('close',()=>{stopAudio();body.replaceChildren()});
function confirmClear(title,info,label,fn){
  openModal(title);
  const bar=el('div','buttons'),yes=action(label,()=>{dialog.close();fn()});
  yes.className='pill primary';bar.append(action('Cancel',()=>dialog.close()),yes);
  body.append(el('p','muted',info),bar);
}
const same=(a,b)=>a&&b&&a.from===b.from&&a.to===b.to&&a.text===b.text&&a.answer===b.answer;
function remember(t){
  if(!prefs.history)return;
  past=[t,...past.filter(x=>!same(t,x))].slice(0,60);put('recent',past);
}
function favorite(t){return saved.some(x=>same(t,x))}
function toggleSave(t){
  if(!t)return;
  const exists=favorite(t);
  if(!exists&&saved.length>=200){toast('Saved is full. Remove a translation to save another.');return}
  saved=exists?saved.filter(x=>!same(t,x)):[t,...saved];
  put('saved',saved);controls();renderTurns(false);
  if(!dialog.open)toast(exists?'Removed from Saved':'Translation saved');
}
async function copy(text){
  if(!text)return;
  try{await navigator.clipboard.writeText(text);toast('Copied to clipboard')}
  catch{
    const field=el('textarea');field.value=text;field.readOnly=true;field.style.cssText='position:fixed;top:-200px';
    document.body.append(field);field.select();
    let copied=false;try{copied=document.execCommand('copy')}catch{}field.remove();
    if(copied)toast('Copied to clipboard');
    else{
      openModal('Copy text');const box=el('textarea');box.value=text;box.rows=7;box.style.width='100%';box.readOnly=true;
      body.append(el('p','muted','Select the text and use your device’s Copy command.'),box);box.select()
    }
  }
}
function langButton(index){
  const lang=L[pair[index]],b=$(index?'to':'from');
  b.innerHTML=flag(lang)+'<span>'+lang.name+'</span>'+icon('chevron');
  b.setAttribute('aria-label',(index?'Translate to ':'Translate from ')+lang.name);
  b.title=(index?'Translate to ':'Translate from ')+lang.name;
}
function controls(){
  const hasInput=!!input.value.trim(),hasAnswer=!!current;
  $('counter').textContent=input.value.length.toLocaleString('en-US')+' / 2,000';
  $('clear').hidden=!input.value||!!recording;
  $('hear').disabled=!hasInput||!!recording;
  for(const id of ['save','listen','expand','copy'])$(id).disabled=!hasAnswer;
  const marked=favorite(current);
  $('save').classList.toggle('marked',marked);
  $('save').title=marked?'Remove from saved':'Save translation';
  $('save').setAttribute('aria-label',$('save').title);
  $('translate').textContent=active&&!chat?'Cancel':'Translate';
  $('translate').title=active&&!chat?'Cancel translation':'Translate (Ctrl or ⌘ + Enter)';
  $('send').innerHTML=active&&chat?icon('close')+'<span>Cancel</span>':icon('translate')+'<span>Translate</span>';
  $('send').setAttribute('aria-label',active&&chat?'Cancel translation':'Translate message');
  input.readOnly=message.readOnly=!!recording;
  $('translate').disabled=$('send').disabled=!!recording;
  for(const [id,index] of [['speak',0],['mic0',0],['mic1',1]]){
    const b=$(id),on=recording?.id===id;
    b.classList.toggle('recording',on);
    b.innerHTML=icon(on?'stop':'mic')+'<span>'+(on?'Stop':id==='speak'?'Speak':L[pair[index]].name)+'</span>';
    b.title=on?'Stop listening':'Speak in '+L[pair[index]].name;
    b.setAttribute('aria-label',b.title);
  }
  const lang=L[pair[writer]];
  $('writer').innerHTML=lang.name+icon('swap');$('writer').setAttribute('aria-label','Typing in '+lang.name+'. Switch language');
  message.placeholder='Type in '+lang.name+'…';message.lang=lang.code;
  $('privacy').querySelector('span').textContent=prefs.allowOnline?
    'Online text goes to MyMemory. Your browser may process speech online.':
    'Online text translation is off. Your browser may process speech online.';
}
function display(t){
  current=t;
  $('output').lang=pair[1];$('output').textContent=t?.answer||'';
  const i=t&&t.to==='hi'?phraseNumber(t.answer,'hi'):-1;
  $('reading').textContent=i>=0?latinHindi[i]:'';
  $('outgroup').scrollTop=0;
  controls();
}
function resetJob(){
  if(active){active.abort();active=null}
  status();controls();
}
function setPair(next,restore=null){
  abortMic();resetJob();stopAudio();
  if(pair[0]!==next[0]||pair[1]!==next[1])put('pair',next);
  pair=next;
  langButton(0);langButton(1);input.lang=pair[0];writer=0;
  if(restore)input.value=restore.text;
  const localAnswer=phrasebook(input.value,...pair);
  display(restore||(localAnswer?{text:input.value,answer:localAnswer,from:pair[0],to:pair[1],via:'Phrasebook'}:null));
  showPhrases();renderTurns(false);
}
function swap(){
  abortMic();
  const t=current;
  if(t)input.value=t.answer;
  setPair([pair[1],pair[0]],t?{...t,from:t.to,to:t.from,text:t.answer,answer:t.text}:null);
}
function languagePicker(index){
  openModal(index?'Translate to':'Translate from','picker');
  const label=el('label','search');label.innerHTML=icon('search');
  const field=el('input');field.type='search';field.placeholder='Search 32 languages';field.setAttribute('aria-label','Search languages');
  label.append(field);const list=el('div','options');body.append(label,list);
  function fill(){
    const q=field.value.toLowerCase().trim();
    const options=Object.values(L).filter(l=>l.name.toLowerCase().includes(q)||l.native.toLowerCase().includes(q)||l.code===q)
      .sort((a,b)=>a.name.localeCompare(b.name));
    list.replaceChildren();
    for(const l of options){
      const chosen=l.code===pair[index];
      const b=btn('option'+(chosen?' on':''),'',l.name,()=>{
        dialog.close();
        if(chosen)return;
        if(l.code===pair[1-index])return swap();
        const submitted=!!current;
        const next=pair.slice();next[index]=l.code;setPair(next);
        if(!chat&&submitted&&input.value.trim()&&!current&&index===1)run();
      });
      b.innerHTML=flag(l)+'<span>'+l.name+'</span>'+(l.name!==l.native?'<span class="native" lang="'+l.code+'">'+l.native+'</span>':'')+
        '<span class="grow"></span>'+(chosen?icon('check'):'');
      list.append(b);
    }
    if(!options.length)list.append(el('p','empty','No matching languages. Try another spelling.'));
    list.scrollTop=0;
  }
  fill();field.oninput=fill;
  field.onkeydown=e=>{if(e.key==='Enter')list.querySelector('button')?.click()};
  if(matchMedia('(min-width: 741px)').matches)field.focus();
}
function mode(value){
  if(chat===value)return;
  abortMic();resetJob();stopAudio();chat=value;
  $('single').setAttribute('aria-pressed',!chat);$('dual').setAttribute('aria-pressed',chat);
  $('standard').hidden=chat;$('discussion').hidden=!chat;
  controls();showPhrases();renderTurns();
}
const symbols=['hand','heart','pin','tag','sun','chat','help','translate','hand','chat','chat','pin','sun','hand','check','close','heart','chat','help','heart','translate','sun','sun','heart'];
function showPhrases(){
  const lang=L[pair[chat?writer:0]];
  const list=$('phraseList');list.replaceChildren();
  for(const i of deck){
    const text=lang.phrases[i],b=btn('phrase','',text,()=>{
      abortMic();resetJob();stopAudio();
      (chat?message:input).value=text;
      if(!chat)display(null);
      run();
      if(matchMedia('(max-width:740px)').matches)$('standard').parentElement.scrollIntoView({block:'nearest'});
    });
    b.innerHTML='<span class="pic">'+icon(symbols[i])+'</span>';
    const s=el('span','',text);s.dir='auto';s.lang=lang.code;b.append(s);list.append(b);
  }
}
$('shuffle').onclick=()=>{
  let available=symbols.map((_,i)=>i).filter(n=>!deck.includes(n));
  deck=Array.from({length:4},()=>available.splice(Math.floor(Math.random()*available.length),1)[0]);showPhrases();
};
function writerTo(n){writer=n;controls();showPhrases()}
function renderTurns(bottom=true){
  if(!chat)return;
  const log=$('chatlog'),scroll=log.scrollTop;
  log.replaceChildren();
  if(!turns.length){
    const intro=el('div','empty');
    intro.innerHTML=icon('chat')+'Tap a language to speak, or type a message below.<br>Both sides of the conversation will appear here.';
    log.append(intro);
  }
  for(const t of turns){
    const wrap=el('article','turn'+(t.from===pair[1]?' other':''));
    const question=el('p','',t.text),answer=el('p','answer',t.answer);
    question.lang=t.from;answer.lang=t.to;question.dir=answer.dir='auto';
    const bar=el('div','actions'),say=btn('ico','sound','Listen in '+L[t.to].name,()=>read(t.answer,t.to,say));
    const starred=favorite(t);
    bar.append(el('span','meta',L[t.from].name+' · '+L[t.to].name),el('span','grow'),say,
      btn('ico'+(starred?' marked':''),'bookmark',starred?'Remove from Saved':'Save translation',()=>toggleSave(t)),
      btn('ico','copy','Copy translation',()=>copy(t.answer)));
    wrap.append(question,answer,bar);log.append(wrap);
  }
  $('copychat').disabled=$('clearchat').disabled=!turns.length;
  log.scrollTop=bottom?log.scrollHeight:scroll;
}
function resize(){message.style.height='auto';message.style.height=Math.min(110,message.scrollHeight)+'px'}
async function run(device=false){
  if(recording)return;
  if(active){resetJob();return}
  stopAudio();
  const field=chat?message:input,text=field.value.trim(),idx=chat?writer:0;
  if(!text){field.focus();status('Type a message or tap the microphone to speak.');return}
  const from=pair[idx],to=pair[1-idx];
  if(!chat)display(null);
  const controller=new AbortController();active=controller;controls();
  const report=v=>{if(active===controller)status(v)};
  try{
    const {answer,via}=await interpret({text,from,to,signal:controller.signal,allowOnline:prefs.allowOnline,device,report});
    if(active!==controller)return;
    const t={text,from,to,answer,via};status();remember(t);
    if(chat){
      turns.push(t);message.value='';writerTo(1-idx);resize();renderTurns();
    }else display(t);
    if(prefs.autoplay&&!dialog.open)read(answer,to,chat?$('chatlog').lastElementChild.querySelector('.ico'):$('listen'));
  }catch(err){
    if(active!==controller)return;
    const capability=await browserAvailable(from,to);
    if(active!==controller)return;
    const buttons=[action('Retry',()=>run(device))];
    if(!device&&prefs.allowOnline&&capability!=='unavailable')buttons.push(action('Use browser translation',()=>run(true)));
    buttons.push(action('Settings',settings));
    status(err.message||'Translation unavailable. Try again.',true,buttons);
  }finally{if(active===controller){active=null;controls()}}
}
$('single').onclick=()=>mode(false);$('dual').onclick=()=>mode(true);
$('swap').onclick=swap;$('from').onclick=()=>languagePicker(0);$('to').onclick=()=>languagePicker(1);
$('writer').onclick=()=>{abortMic();resetJob();writerTo(1-writer);message.focus()};
$('translate').onclick=$('send').onclick=()=>run();
$('save').onclick=()=>toggleSave(current);$('copy').onclick=()=>copy(current?.answer);
$('clear').onclick=()=>{abortMic();resetJob();stopAudio();input.value='';display(null);input.focus()};
input.oninput=()=>{stopAudio();resetJob();display(null)};
message.oninput=()=>{resetJob();resize()};
for(const f of [input,message])f.onkeydown=e=>{
  if(!e.isComposing&&e.key==='Enter'&&(e.metaKey||e.ctrlKey||(chat&&!e.shiftKey))){
    e.preventDefault();if(!active)run();
  }
};
$('copychat').onclick=()=>copy(turns.map(t=>L[t.from].name+' · '+t.text+'\n'+L[t.to].name+' · '+t.answer).join('\n\n'));
$('clearchat').onclick=()=>{resetJob();confirmClear('Clear conversation?','The transcript will be removed. Saved translations and History are kept separately.','Clear chat',()=>{turns=[];message.value='';writerTo(0);renderTurns()})};
$('expand').onclick=()=>{
  if(!current)return;
  openModal(L[current.to].name+' translation','large');
  const big=el('div','largeText',current.answer);big.dir='auto';big.lang=current.to;body.append(big);
};

function collection(isSaved){
  const items=isSaved?saved:past;
  openModal(isSaved?'Saved translations':'History');
  if(!items.length){
    const box=el('div','empty');box.innerHTML=icon(isSaved?'bookmark':'history');
    box.append(el('p','',isSaved?'Tap the bookmark on a translation to save it here.':prefs.history?'Your recent translations will appear here.':'Translation history is turned off in Settings.'));
    body.append(box);return
  }
  const top=el('div','sectionTitle');
  top.append(el('p','muted',items.length+(items.length===1?' translation':' translations')+' on this device'));
  if(!isSaved){
    const clear=action('Clear history',()=>confirmClear('Clear history?','This removes recent translations from this browser. Saved translations are kept.','Clear history',()=>{past=[];put('recent',[]);toast('History cleared')}));
    clear.className='sub danger';top.append(clear);
  }
  body.append(top);
  for(const t of items){
    const row=el('div','savedRow');
    const entry=action('',()=>{dialog.close();mode(false);setPair([t.from,t.to],t)});
    entry.className='entry';
    const a=el('span','',t.text),b=el('span','',t.answer);a.dir=b.dir='auto';a.lang=t.from;b.lang=t.to;
    entry.append(el('small','',L[t.from].name+' to '+L[t.to].name),a,b);
    const del=btn('ico','trash',isSaved?'Remove saved translation':'Remove from history',()=>{
      if(isSaved)toggleSave(t);else{past=past.filter(x=>x!==t);put('recent',past)}
      collection(isSaved);
    });
    row.append(entry,del);body.append(row);
  }
}
function settings(){
  openModal('Settings');
  function setting(key,title,info,options){
    const label=el('label','setting'),group=el('div');
    group.append(el('span','',title),el('p','',info));
    const control=el(options?'select':'input',options?'':'switch');
    control.setAttribute('aria-label',title);
    if(options){
      for(const val of options)control.add(new Option(val+'×',val));
      control.value=prefs[key];
    }else{
      control.type='checkbox';control.role='switch';control.checked=prefs[key];
    }
    control.onchange=()=>{
      prefs[key]=options?Number(control.value):control.checked;
      put('prefs',prefs);
      if(key==='allowOnline')resetJob();
      if(key==='history'&&!prefs.history){past=[];put('recent',[])}
      controls();
    };
    label.append(group,control);body.append(label);
  }
  setting('autoplay','Speak translations','Play the translation when it appears. Some browsers require a tap on Listen.');
  setting('rate','Playback speed','Applies to both languages.',[0.65,0.8,1,1.2,1.5]);
  setting('history','Keep history','Store the last 60 translations in this browser. Turning this off clears history. Bookmarks stay saved.');
  setting('allowOnline','Online text translation','Use MyMemory when a built-in phrase or ready browser model is unavailable. Turn off to use only phrases and your browser’s Translator, which may download a language pack.');
  const info=el('div','note');
  info.innerHTML='<p><strong>Text and voice privacy</strong></p><p>Online translation sends the text you submit, including voice transcripts, to <a href="https://mymemory.translated.net/doc/usagelimits.php" target="_blank" rel="noopener noreferrer">MyMemory</a>. Free daily limits apply. Avoid sending private information.</p><p>Your browser may send speech or playback text to its own service, even with online text translation off. Lingua never saves audio. Voice support varies by browser and language.</p><p>Changing the target language can translate the current text again. Conversation transcripts stay in this tab until cleared or reloaded. Individual turns follow your history setting.</p>';
  const download=el('a','sourceLink','Download source code (.zip)');
  download.href='./Lingua-source.zip';download.download='Lingua-source.zip';
  body.append(info,download);
}
$('settings').onclick=$('privacy').onclick=settings;
$('saved').onclick=()=>collection(true);$('history').onclick=()=>collection(false);

function stopAudio(){
  if(!playing)return;
  const old=playing;playing=null;
  old.button?.classList.remove('playing');clearTimeout(old.timer);
  window.speechSynthesis?.cancel();
}
function read(text,language,button){
  if(!text)return;
  abortMic();
  const toggle=playing?.button===button;stopAudio();if(toggle)return;
  const synth=window.speechSynthesis;
  if(!synth||!window.SpeechSynthesisUtterance){toast('This browser doesn’t support spoken playback.');return}
  const lang=L[language],voices=synth.getVoices();
  const voice=voices.find(v=>v.lang.replace('_','-')===lang.locale)||voices.find(v=>v.lang.split(/[-_]/)[0]===language);
  if(voices.length&&!voice){toast('No '+lang.name+' voice found. Add one in your device’s speech settings.');return}
  const utterance=new SpeechSynthesisUtterance(text);
  utterance.lang=lang.locale;utterance.rate=prefs.rate;
  if(voice)utterance.voice=voice;
  const now={button,utterance};playing=now;button?.classList.add('playing');
  const done=err=>{
    if(playing!==now)return;
    button?.classList.remove('playing');playing=null;clearTimeout(now.timer);
    if(err)toast('Couldn’t play '+lang.name+'. Check your device’s speech settings or tap Listen again.');
  };
  utterance.onend=()=>done(false);
  utterance.onerror=()=>done(true);
  utterance.onstart=()=>clearTimeout(now.timer);
  now.timer=setTimeout(()=>{if(playing===now){stopAudio();toast('Playback unavailable. Try a voice in your device settings.')}},8500);
  try{synth.speak(utterance)}catch{done(true)}
}
$('hear').onclick=()=>read(input.value,pair[0],$('hear'));
$('listen').onclick=()=>read(current?.answer,pair[1],$('listen'));
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
function abortMic(){
  if(!recording)return;
  const m=recording;recording=null;clearTimeout(m.timer);
  try{m.rec.abort()}catch{}
  m.field.value=m.original;
  if(!chat)display(m.previous);else {resize();controls()}
  status();
}
function microphone(id,index){
  if(recording?.id===id){
    if(!recording.timer){abortMic();return}
    try{recording.rec.stop()}catch{abortMic()}
    return
  }
  abortMic();resetJob();stopAudio();
  if(!Recognition){
    status('Speech recognition isn’t supported here. Use your keyboard’s microphone, type, or open in Chrome.',true);return;
  }
  if(chat)writerTo(index);
  const field=chat?message:input,lang=L[pair[index]];
  let rec;
  try{rec=new Recognition()}catch{status('Speech is unavailable. Try typing your message.',true);return}
  const m={rec,id,field,original:field.value,previous:current,words:'',final:''};
  recording=m;controls();
  rec.lang=lang.locale;rec.continuous=false;rec.interimResults=true;rec.maxAlternatives=1;
  status('Allow microphone access to speak in '+lang.name+'.');
  const fail=reason=>{
    if(m!==recording)return;
    abortMic();
    status(reason,true);
  };
  rec.onstart=()=>{
    if(m!==recording)return;
    status('Listening in '+lang.name+'… Pause or tap Stop when you’re done.',false,[action('Cancel',abortMic)]);
    m.timer=setTimeout(()=>{if(m===recording){try{rec.stop()}catch{abortMic()}}},45000);
  };
  rec.onresult=e=>{
    if(m!==recording)return;
    const results=Array.from(e.results);
    m.words=results.map(x=>x[0].transcript).join(' ').trim();
    m.final=results.filter(x=>x.isFinal).map(x=>x[0].transcript).join(' ').trim();
    field.value=m.words;
    if(chat)resize();else display(null);
  };
  rec.onerror=e=>fail(({
    'not-allowed':'Microphone access was denied. Allow the microphone in browser settings or type your message.',
    'service-not-allowed':'Speech recognition is blocked by this browser. Try keyboard dictation or type instead.',
    'audio-capture':'No working microphone found. Check your device or type a message.',
    'language-not-supported':lang.name+' recognition isn’t available on this device. Try typing instead.',
    'no-speech':'No speech detected. Tap the microphone again and speak clearly.',
    'network':'The browser’s speech service is unavailable. Check your connection or type a message.'
  })[e.error]||'Couldn’t hear that. Try again or type your message.');
  rec.onend=()=>{
    if(m!==recording)return;
    const transcript=m.words||m.final;
    if(!transcript){fail('No speech detected. Tap the microphone and try again.');return}
    clearTimeout(m.timer);recording=null;field.value=transcript.slice(0,MAX);controls();
    if(transcript.length>MAX){status('That recording exceeded 2,000 characters. Check the shortened text before translating.',true);return}
    if(!m.final){status('Check the transcript, then tap Translate.');return}
    run();
  };
  try{rec.start()}catch{fail('Microphone unavailable. Check browser permissions or type a message.')}
}
$('speak').onclick=()=>microphone('speak',0);
$('mic0').onclick=()=>microphone('mic0',0);$('mic1').onclick=()=>microphone('mic1',1);
window.addEventListener('pagehide',()=>{abortMic();stopAudio();resetJob()});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!dialog.open){abortMic();stopAudio();resetJob()}
});
window.speechSynthesis?.getVoices();
setPair(pair);
