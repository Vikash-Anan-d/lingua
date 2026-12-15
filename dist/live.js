import {languages as L} from './phrases.js';
import {detectText,direction,stamp,formatTranscript,clues,hindiNeedsScriptReview} from './detect.js';
import {interpret} from './engine.js';
import {ContextReader} from './context.js';
import {Dictation} from './dictation.js';
import {PairEngine} from './pair.js';
import {icon} from './icons.js';
import {Capture,Inference} from './capture.js';

const $=id=>document.getElementById(id);
const node=(tag,cls='',value='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=value;return n};
const button=(label,name,fn,cls='ico')=>{
  const b=node('button',cls);b.title=label;b.setAttribute('aria-label',label);
  if(name)b.innerHTML=icon(name);else b.textContent=label;
  b.onclick=fn;return b;
};


export function createLive({prefs,save,getPair,setHome,toast,copy,openModal,body,dialog,confirmClear,read,stopAudio}){
  const studio=$('studio'),stream=$('stream'),typed=$('liveText');
  const langList=Object.values(L).sort((a,b)=>a.name.localeCompare(b.name));
  const spoken=$('spoken'),home=$('home'),both=$('both'),aloud=$('aloud'),addMic=$('addMic');
  const languages=(select,auto=false)=>{
    if(auto)select.add(new Option('Auto-detect','auto'));
    for(const lang of langList)select.add(new Option(lang.name,lang.code));
  };
  spoken.add(new Option('Auto-detect','auto'));
  spoken.add(new Option('English + Hindi','en-hi'));
  languages(spoken);languages(home);
  const bilingual=()=>spoken.value==='en-hi';
  const paired=()=>prefs.home==='hi'||prefs.home==='en';
  const other=()=>prefs.home==='hi'?'en':'hi';
  const link=new URLSearchParams(location.search);
  const englishLink=link.get('speaker')==='en'&&link.get('pair')==='en-hi';
  if(link.get('pair')==='en-hi'){
    prefs.spoken='en-hi';prefs.both=true;
    if(!paired()||englishLink)prefs.home='hi';
  }
  const Native=window.SpeechRecognition||window.webkitSpeechRecognition;
  const phoneLayout=window.matchMedia('(max-width: 740px) and (pointer: coarse)');
  const fastMic=$('fastMic');
  fastMic.checked=prefs.liveBrowserSpeech===true;
  const englishOnly=()=>spoken.value==='en'&&(!shared||!addMic.checked||prefs.home==='hi');
  const streaming=()=>bilingual()||englishOnly();
  const selected=()=>englishOnly()?'en':speaker;
  const pushToTalk=$('pushToTalk'),holdMic=$('holdMic'),tapMic=$('tapMic');
  pushToTalk.checked=prefs.livePushToTalk!==false;
  const gated=()=>!shared&&pushToTalk.checked;
  const canUseBrowserSpeech=()=>!!Native&&!shared&&(streaming()||spoken.value==='hi');
  const fast=()=>canUseBrowserSpeech()&&fastMic.checked;
  const browserLanguage=()=>spoken.value==='hi'?'hi':selected();
  const quality=$('quality');
  quality.checked=englishLink||prefs.quality!==false;
  const enhanced=()=>streaming()&&!fast()&&quality.checked&&selected()==='en';
  quality.onchange=()=>{prefs.quality=quality.checked;save();refresh()};
  const englishLocale=$('englishLocale');
  englishLocale.value=prefs.englishLocale==='en-US'?'en-US':'en-IN';
  englishLocale.onchange=()=>{prefs.englishLocale=englishLocale.value;save()};
  let speaker=englishLink?'en':'auto',draftKey;
  const normalize=s=>s.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}\p{M}]/gu,'');
  function loopback(text,lang){
    const echo=session?.echo;
    return echo&&lang===echo.lang&&performance.now()<=echo.until&&normalize(text)===echo.key;
  }
  function clearDraft(key){
    if(key!=null&&key!==draftKey)return;
    draftKey=null;
    $('draft').hidden=true;
    $('draftWords').textContent='';
    paintFloat();
  }
  function draft(key,text,code,source){
    if(!session||session.paused||!text||!L[code])return;
    if(draftKey!=null&&draftKey>key)return;
    if(draftKey===key&&$('draftWords').textContent===text)return;
    clearDraft();draftKey=key;
    $('draft').hidden=false;
    $('draftLabel').textContent=L[code].name+' · Listening…';
    $('draftWords').textContent=text;
    $('commitLine').hidden=!session?.native&&!session?.context;
    paintFloat();
  }
  $('commitLine').onclick=()=>{
    if(!session||session.paused||draftKey==null)return;
    if(session.native)session.capture.commit?.();
    else session.pair?.commit(draftKey);
  };
  const cap=$('liveState');
  let shared=false,session=null,partner,origin,rows=[],floating=null,clockId,wake,levelAt=0,talkToken=0;
  let textJobs=new Set(),serial=Promise.resolve();
  function elapsed(){return origin==null?0:(performance.now()-origin)/1000}
  function notice(message='',alert=false){
    cap.classList.toggle('alert',alert);$('phase').textContent=message||'Ready when you are';
    paintFloat();
  }
  function partnerDefault(){
    const candidate=getPair().find(x=>x!==prefs.home);
    return candidate|| (prefs.home==='en'?'hi':'en');
  }
  function showPhoneMic(){
    $('phoneMic').hidden=!Native||shared||!paired()||spoken.value!=='auto'||!!session;
  }
  function refresh(){
    if(!L[prefs.home])prefs.home='hi';
    home.value=prefs.home;
    if(!session){
      spoken.value=L[prefs.spoken]||prefs.spoken==='en-hi'&&paired()?prefs.spoken:'auto';
      both.checked=prefs.both??true;
      aloud.checked=prefs.aloud??false;
    }
    if(!partner||partner===prefs.home)partner=partnerDefault();
    if(bilingual())partner=other();
    else if(shared&&spoken.value!=='auto'&&spoken.value!==prefs.home)partner=spoken.value;
    if(fast()&&bilingual()&&speaker==='auto')speaker=other();
    $('speakerLock').hidden=!streaming();
    $('speakerButtons').hidden=!bilingual();
    $('qualityLabel').hidden=!streaming()||fast()||selected()!=='en';
    quality.disabled=!!session;
    $('englishOptions').hidden=!streaming()||enhanced();
    $('lockHelp').hidden=!bilingual();
    $('headphoneHint').hidden=!aloud.checked;
    $('pushToTalkLabel').hidden=shared;
    $('fastLabel').hidden=!canUseBrowserSpeech();
    showPhoneMic();
    $('fastNote').hidden=!fast();
    $('fastMic').disabled=!!session;
    $('detectBoth').hidden=fast();
    for(const [id,code] of [['detectBoth','auto'],['lockEnglish','en'],['lockHindi','hi']])$(id).setAttribute('aria-pressed',speaker===code);
    $('lockHelp').textContent=speaker==='auto'?'Auto detects either speaker. Choose a language for faster captions.':'Listening in '+L[speaker].name+'. Tap Auto for both languages.';
    if(fast())$('lockHelp').textContent='Tap English or हिन्दी when the speaker changes.';
    $('room').setAttribute('aria-pressed',!shared);$('shared').setAttribute('aria-pressed',shared);
    $('sourceHint').textContent=shared?'Choose your meeting or video tab and enable Share audio. For a desktop app, use a screen with system audio.':'Speak naturally, one person at a time. Pause briefly between speakers.';
    $('bothLabel').hidden=shared||spoken.value!=='auto';$('addMicLabel').hidden=!shared;
    const two=shared?addMic.checked:both.checked&&spoken.value==='auto';
    $('directionHint').hidden=false;
    $('directionHint').textContent=two?'Replies in '+L[prefs.home].name+' go to '+L[partner].name+' until a different language is detected.':shared?'You can type a reply below. Audio plays on your device only.':'Captions appear in '+L[prefs.home].name+'.';
    if(streaming()&&!shared){
      $('sourceHint').textContent='Keep speaking. Lingua listens for a complete thought before translating it.';
      $('directionHint').textContent=selected()==='auto'?'English to Hindi and Hindi to English':L[selected()].name+' to '+L[selected()===prefs.home&&bilingual()?other():prefs.home].name;
    }
    $('notice').textContent='Get permission before interpreting others. Speech runs on-device after the initial download '+(streaming()?(selected()==='auto'||shared&&addMic.checked?'(about 118 MB). ':selected()==='hi'?'(about 45 MB). ':'(about 77 MB). '):'(about 70 MB). ')+(prefs.allowOnline?'Online translations send text to MyMemory. ':'Online text translation is off. ')+'Live transcripts stay in this tab. Keep it open and your device awake.';
    if(fast())$('notice').textContent='Get permission before interpreting others. Your browser may send microphone audio to its speech service. '+(prefs.allowOnline?'Online translation sends finalized text to MyMemory. ':'Online text translation is off. ');
    if(enhanced()){
      $('sourceHint').textContent='Keep speaking while '+L[prefs.home].name+' captions appear.';
      $('notice').textContent='Get permission before interpreting others. Enhanced English runs on your device after a 50 MB download. '+(prefs.allowOnline?'Only committed text goes to MyMemory. ':'Online text translation is off. ')+'Keep this tab open and your device awake.';
    }
    if(gated())$('sourceHint').textContent='Set up the microphone, then hold to speak or tap to start and stop.';
    if(gated()&&fast())$('sourceHint').textContent='Hold to speak or tap to start and stop. Wait for Listening before speaking.';
    if(!session)showStart();
    if(!rows.length)empty();
  }
  function empty(){
    const panel=node('div','capEmpty'),bars=node('div','soundPrint');
    [7,14,22,13,28,41,23,48,31,57,39,22,46,29,17,24,13,8].forEach((n,i)=>{
      const b=node('b');b.style.cssText='--h:'+n+'px;--opacity:'+(.35+n/90)+';--d:'+(-i%7)*.12+'s';bars.append(b);
    });
    bars.setAttribute('aria-hidden','true');panel.append(bars);
    const running=session?.ready&&!session.demo;
    panel.append(node('h3','',session?.demo?'Voice sample':running?'Listening for speech…':'Live captions in '+L[prefs.home].name),
      node('p','',session?.demo?'Detecting and translating a recorded example on your device.':running?'Watch for translations as you speak. Keep talking through the next sentence.':'Start a session or type below. Each line shows the original words and the translation.'));
    if(!session){
      const demo=button('Try a voice sample','play',()=>start(true),'try');
      demo.append('Try a voice sample');panel.append(demo);
    }
    stream.replaceChildren(panel);tools();
  }
  function tools(){
    const locked=!!session||textJobs.size>0;
    $('liveClear').disabled=locked||!rows.length;
    $('liveCopy').disabled=$('liveSave').disabled=!rows.length;
    $('liveInputs').disabled=locked;
  }
  function view(){
    const s=session;
    showPhoneMic();
    $('fastMic').disabled=!!s;
    pushToTalk.disabled=!!s;
    micButtons(s);
    for(const id of ['detectBoth','lockEnglish','lockHindi'])$(id).disabled=!!s?.demo;
    studio.classList.toggle('isRunning',!!s?.ready&&!s.paused);
    $('startLive').classList.toggle('stopLive',!!s);
    showStart();
    $('pauseLive').hidden=!s?.ready||s.demo;
    $('pauseLive').innerHTML=s?.paused?icon('play')+'Resume':icon('pause')+'Pause';
    if(!rows.length)empty();tools();paintFloat();
  }
  function micButtons(s){
    $('micTurnControls').hidden=!s?.pushToTalk||!s.ready||s.finishing;
    holdMic.disabled=!!s?.paused||s?.micMode==='tap';
    tapMic.disabled=!!s?.paused||s?.micMode==='hold';
    holdMic.setAttribute('aria-pressed',s?.micMode==='hold');
    tapMic.setAttribute('aria-pressed',s?.micMode==='tap');
    tapMic.textContent=s?.micMode==='tap'?'Tap to stop':'Tap to speak';
  }
  function showStart(){
    $('startLive').innerHTML=session?icon('stop')+'Stop':icon(shared?'monitor':'wave')+
      (shared?'Share audio':gated()?'Set up microphone':'Start listening');
  }
  function paintFloat(){
    if(!floating||floating.closed)return;
    const d=floating.document,r=rows.at(-1);
    d.getElementById('original').textContent=r?.text||'Lingua';
    d.getElementById('caption').textContent=r?.answer||r?.error||(!r?'Waiting for speech…':'Translating…');
    const recent=rows.findLast(item=>item.answer);
    if(!$('draft').hidden){
      d.getElementById('original').textContent=$('draftWords').textContent;
      d.getElementById('caption').textContent=recent?.answer||'Listening…';
    }else if(r?.pending&&recent)d.getElementById('caption').textContent=recent.answer;
    d.getElementById('state').textContent=$('phase').textContent;
    d.getElementById('end').hidden=!session;
    d.getElementById('pause').hidden=!session?.ready||session.demo;
    d.getElementById('pause').textContent=session?.paused?'Resume':'Pause';
  }
  function closeFloat(){if(floating&&!floating.closed)floating.close();floating=null;$('popout').innerHTML=icon('float')+'Float captions'}
  async function float(){
    if(floating&&!floating.closed){closeFloat();$('popout').innerHTML=icon('float')+'Float captions';return}
    try{
      floating=window.documentPictureInPicture?await window.documentPictureInPicture.requestWindow({width:485,height:230}):window.open('','lingua-captions','popup=yes,width=495,height=250');
      if(!floating)throw Error();
      const d=floating.document;
      d.title='Lingua captions';
      d.body.innerHTML='<style>body{margin:0;background:#12382f;color:#f8fffc;font:16px/1.45 system-ui;padding:14px 18px;overflow-wrap:anywhere}main{display:flex;gap:7px;align-items:center;margin-bottom:9px}#state{font-size:13px;flex:1;color:#b6decf}button{color:#fff;font:14px system-ui;background:#2c594d;border:1px solid #6c978c;border-radius:9px;padding:6px 11px;cursor:pointer}#original{color:#b9ded3}#caption{font-size:24px;margin-top:5px;font-weight:550}</style><main><span id="state"></span><button id="pause"></button><button id="end">Stop</button></main><div id="original" dir="auto"></div><div id="caption" dir="auto" aria-live="polite"></div>';
      d.getElementById('end').onclick=()=>stop();d.getElementById('pause').onclick=pause;
      floating.addEventListener('pagehide',()=>{floating=null;$('popout').innerHTML=icon('float')+'Float captions'},{once:true});
      $('popout').innerHTML=icon('float')+'Close captions';paintFloat();
      if(!window.documentPictureInPicture)toast('Opened a separate window. Keep it beside your meeting.');
    }catch{closeFloat();toast('Floating captions unavailable. Try desktop Chrome or allow pop-ups.')}
  }
  function speak(r,b,automatic=false,finished){
    if(!r.answer||dialog.open){finished?.();return}
    const token=++talkToken;
    const s=session;
    // Keep the recorder and all in-flight decoders alive during read-aloud.
    // Browser echo cancellation plus a matching-playback guard suppress feedback.
    const echo={lang:r.to,key:normalize(r.answer),until:Infinity};
    if(s)s.echo=echo;
    read(r.answer,r.to,b,ok=>{
      echo.until=performance.now()+(ok?1800:0);
      setTimeout(()=>finished?.(),80);
      if(!ok&&automatic&&session===s&&aloud.checked&&token===talkToken){
        // Text continues even on devices with no matching voice.
        aloud.checked=false;prefs.aloud=false;$('headphoneHint').hidden=true;save();
      }
    });
  }
  function render(r){
    const row=r.dom,meta=node('div');
    row.className='capItem'+(r.from===prefs.home?' mine':'');
    const source=L[r.from]?.name||'Unknown',target=L[r.to]?.name;
    meta.append(node('span','meta',stamp(r.start)+' · '+source+(target&&r.from!==r.to?' to '+target:'')),node('span','grow'));
    if(r.answer){
      const play=button('Listen in '+target,'sound',()=>speak(r,play));
      r.play=play;meta.append(play,button('Copy translation','copy',()=>copy(r.answer)));
    }
    if(!r.pending){
      const label=r.uncertain?'Check wording':'Edit';
      const change=button(label,null,()=>edit(r),r.uncertain?'edit uncertain':'edit');
      if(r.uncertain)change.title='Speech was unclear. Check the words and translate again.';
      meta.append(change);
    }
    const original=node('p','',r.text);original.dir='auto';original.lang=r.from||'';
    row.replaceChildren(meta,original);
    if(r.answer&&r.from!==r.to){
      const translated=node('p','translation',r.answer);translated.dir='auto';translated.lang=r.to;row.append(translated);
    }
    if(r.error||r.pending)row.append(node('p',r.error?'issue':'muted',r.error||'Translating…'));
    if(rows.at(-1)===r)stream.scrollTop=stream.scrollHeight;
    paintFloat();tools();
  }
  function edit(r){
    openModal('Correct this caption');
    const form=node('div','guide'),labels=node('div','selects');
    const from=node('select'),to=node('select');languages(from);languages(to);
    from.value=r.from||partner;to.value=r.to||prefs.home;
    const a=node('label','','Spoken language'),b=node('label','','Translate to');
    a.append(from);b.append(to);labels.append(a,b);
    const field=node('textarea');field.rows=4;field.value=r.text;field.maxLength=2000;field.dir='auto';
    field.style.cssText='width:100%;padding:12px;border-radius:12px;border:1px solid #cadace';
    const submit=button('Update translation',null,()=>{
      if(!field.value.trim())return field.focus();
      dialog.close();r.uncertain=false;r.from=from.value;r.to=to.value;r.text=field.value.trim();
      if(r.from!==prefs.home)partner=r.from;
      refresh();translateRow(r,false);
    },'primary pill');
    form.append(labels,field,submit);body.append(form);
  }
  async function translateRow(r,play){
    r.answer='';r.error='';r.pending=true;
    const active=session;
    const job=new AbortController();textJobs.add(job);
    render(r);
    try{
      if(!L[r.from])throw Error('Language unclear. Tap Edit and choose the spoken language.');
      if(r.from===r.to)r.answer=r.text;
      else {
        const out=await interpret({text:r.text,from:r.from,to:r.to,signal:job.signal,allowOnline:prefs.allowOnline,report:()=>{}});
        job.signal.throwIfAborted();
        r.answer=out.answer;
      }
    }catch(e){r.error=job.signal.aborted?'Translation stopped. Tap Edit to retry.':e.message}
    finally{r.pending=false;textJobs.delete(job);render(r)}
    if(session&&session.ready&&!session.demo&&!session.paused&&!session.processing)listening(session);
    if(play&&active===session&&(r.source==='typed'||session)&&r.answer&&aloud.checked&&r.from!==r.to&&!session?.paused&&!studio.hidden){
      if(session)playInOrder(session);
      else speak(r,r.play,true);
    }else if(session)playInOrder(session);
  }
  function playInOrder(s){
    if(session!==s||s.finishing||s.paused||s.saying||!aloud.checked||studio.hidden)return;
    while(s.next<rows.length){
      const r=rows[s.next];
      if(r.pending)return;
      s.next++;
      if(!r.answer||r.from===r.to||!r.play)continue;
      s.saying=true;
      speak(r,r.play,true,()=>{s.saying=false;playInOrder(s)});
      return;
    }
  }
  async function add(text,code,start,end,source,uncertain=false){
    if(source!=='typed'&&loopback(text,code))return;
    const duplex=source==='screen'?false:shared?(source==='typed'||addMic.checked):(bilingual()||both.checked&&spoken.value==='auto');
    const way=direction(code,prefs.home,partner,duplex);
    if(way)partner=way.partner;
    const review=source!=='typed'&&code==='hi'&&hindiNeedsScriptReview(text);
    const r={text,uncertain:uncertain||review,from:way?.from,to:way?.to||prefs.home,start,end,source,dom:node('article','capItem')};
    if(!rows.length)stream.replaceChildren();
    rows.push(r);stream.append(r.dom);
    $('liveTime').textContent=stamp(elapsed());
    refresh();
    const work=translateRow(r,true);
    if(session?.ready&&!session.demo&&!session.paused)listening(session);
    await work;
  }
  async function send(){
    const text=typed.value.trim();if(!text){typed.focus();return}
    typed.value='';typed.style.height='';if(!session)notice();
    origin??=performance.now();
    const at=elapsed();
    const guess=bilingual()?(speaker==='auto'?'':speaker):spoken.value!=='auto'&&!shared?spoken.value:'';
    const run=async()=>{
      const code=guess||(bilingual()?( /[\u0900-\u097F]/u.test(text)||clues(text).code==='hi'?'hi':'en'):await detectText(text,''));
      await add(text,code,at,at+2.3,'typed');
    };
    serial=serial.then(run,run);await serial;
  }
  async function keepAwake(){
    if(!session||session.finishing||session.demo||session.paused||document.hidden||wake)return;
    const s=session;
    try{
      const handle=await navigator.wakeLock.request('screen');
      if(s!==session||s.paused||wake){await handle.release();return}
      wake=handle;handle.addEventListener('release',()=>{if(wake===handle)wake=null});
    }catch{}
  }
  function release(){wake?.release().catch(()=>{});wake=null}
  function listening(s){
    if(s!==session)return;
    if(s.finishing)notice('Microphone off · Finishing captions…');
    else if(s.paused)notice('Paused · Resume to listen again');
    else if(s.pushToTalk&&!s.capture.held)notice('Microphone muted · Hold or tap to speak');
    else if(s.native&&!s.capture.listening)notice('Opening browser microphone…');
    else if(textJobs.size)notice('Translating · Still listening…');
    else if(s.native)notice('Listening in '+L[browserLanguage()].name+'…');
    else if(s.pair&&!shared&&selected()!=='auto')notice('Listening in '+L[selected()].name+'…');
    else if(s.overrun)notice('Audio is arriving too fast. Some speech was skipped. Try closing other apps.',true);
    else if(s.queue.length)notice('Transcribing · '+s.queue.length+' waiting');
    else notice(shared?'Listening to shared audio…':'Listening for speech…');
  }
  async function process(s){
    if(s.processing||s.paused||s!==session||!s.ready)return;
    s.processing=true;
    try{
      while(s.queue.length&&session===s&&!s.paused){
        const clip=s.queue.shift();
        notice('Transcribing'+(s.demo?' the sample':s.queue.length?' · '+s.queue.length+' waiting':'')+'…');
        const manual=shared&&clip.source==='mic'?prefs.home:spoken.value;
        const generation=s.generation;
        const result=await s.engine.request({kind:'listen',samples:clip.samples,language:s.demo?'auto':manual},partial=>{
          if(s===session&&generation===s.generation)draft(clip.start,partial.text,partial.source,clip.source);
        });
        if(s.paused||generation!==s.generation)continue;
        clearDraft(clip.start);
        if(s!==session)return;
        const text=result.text.trim();
        if(!text||/^([.?!…\s]+|\[(music|silence|applause)\]|\(music\))$/i.test(text))continue;
        let code=result.source;
        if((s.demo||manual==='auto')&&(!L[code]||result.confidence<.60)){
          const hint=clues(text);
          code=hint.firm?hint.code:await detectText(text,L[code]&&result.confidence>=.25?code:'');
        }
        if(s!==session)return;
        notice('Translating '+(L[code]?.name||'speech')+'…');
        const translation=add(text,code,clip.start,clip.end,clip.source);
        if(s.demo)await translation;
      }
      if(s!==session)return;
      if(s.demo){
        const success=rows.length>s.initial;
        stop(success?'Sample complete · No microphone used':'No words detected in this sample.',!success,true);
      }else if(s.finishing)stop();
      else listening(s);
    }catch(e){
      if(s===session)stop('Couldn’t process the audio. Try again with fewer tabs open or type below.',true);
    }finally{s.processing=false}
  }
  function enqueue(s,clip){
    if(s!==session||s.paused)return;
    if(s.queue.length>=7){s.queue.shift();s.overrun=true}
    s.queue.push(clip);process(s);
  }
  async function start(demo=false){
    if(session)return;
    stopAudio();
    const s={demo,ready:false,paused:false,pushToTalk:!demo&&gated(),queue:[],initial:rows.length,next:rows.length,generation:0};session=s;
    view();
    try{
      if(demo&&globalThis.AudioContext){
        try{
          s.example=new AudioContext();
          s.example.resume().catch(()=>{});
        }catch{}
      }
      if(!demo&&streaming()&&!(fast()&&phoneLayout.matches)){
        s.context=new ContextReader(state=>{
          if(s!==session||enhanced())return;
          const el=$('contextStatus');
          el.hidden=selected()==='hi'&&!shared;
          el.textContent=state==='ready'?'English sentence detection is on':state==='loading'?
            'Loading English sentence detection…':'Using pauses for English captions. Sentence detection could not load.';
        });
      }
        if(streaming()&&(demo||!fast())){
          s.pair=new PairEngine({
            context:s.context,enhanced:quality.checked&&(!demo||enhanced()),
            englishModel:englishLocale.value==='en-IN'?'in':'en',
            line:demo?null:(item,best)=>{
              if(s!==session||s.paused)return;
              clearDraft(item.key);
              add(best.text,best.code,item.start,item.end,item.source,best.uncertain);
            },
            notice:m=>{if(s===session)notice(m)},
            draft:(item,best)=>{
              if(s!==session||s.paused)return;
              if(!best.text)clearDraft(item.key);else draft(item.key,best.text,best.code,item.source);
            },
            complete:(item,best)=>{
              if(s!==session||s.paused)return;
              clearDraft(item.key);
              if(best){
                if(s.demo){
                  const work=add(best.text,best.code,item.start,item.end,item.source,best.uncertain);
                  work.finally(()=>{if(s===session)stop('Sample complete · No microphone used',false,true)});
                  return;
                }
                listening(s);
              }else if(s.demo)stop('No clear words detected in this sample.',true,true);else notice('No clear words. Move closer or choose the speaker’s language.');
            },
            fail:()=>{if(session===s)stop('Speech stopped. Choose Auto-detect to use the multilingual model instead.',true)}
          });
        }
      if(!demo){
        notice(shared?'Choose a tab or screen and include audio.':'Allow microphone access to start.');
        origin??=performance.now();
        if(fast()){
          s.native=true;
          s.capture=new Dictation({
            Recognition:Native,clock:elapsed,code:browserLanguage(),englishLocale:englishLocale.value,context:s.context,pushToTalk:s.pushToTalk,
            ready:()=>{if(s===session){if(browserLanguage()!=='hi')s.context?.start();s.ready=true;view();listening(s);keepAwake()}},
            draft:(key,text,code)=>{
              if(s!==session)return;
              if(text)draft(key,text,code,'mic');else clearDraft();
            },
            final:(text,code,begin,end)=>{
              if(s!==session||s.paused)return;
              clearDraft();add(text.slice(0,2000),code,begin,end,'mic');
            },
            fail:why=>{if(s===session)stop(why,true)}
          });
          clockId=setInterval(()=>{$('liveTime').textContent=stamp(elapsed())},1000);
          if(s.pushToTalk){s.ready=true;view();listening(s);keepAwake()}
          else s.capture.start();
          return;
        }
        s.capture=new Capture({clock:elapsed,chunk:c=>enqueue(s,c),pushToTalk:s.pushToTalk,
          enhanced:source=>s.pair?.enhanced&&(shared&&source==='mic'?prefs.home:selected())==='en',
          feed:s.pair?frame=>s.pair.feed(frame,shared&&frame.source==='mic'?prefs.home:selected()):null,
          level:energy=>{
            if(s!==session||!s.ready||performance.now()-levelAt<85)return;
            levelAt=performance.now();$('level').style.setProperty('--vol',Math.min(6,1+energy*100)+'px');
          },end:reason=>{if(s===session)stop(reason)}});
        await s.capture.start(shared,addMic.checked);
        if(s!==session)return;
        // Capture the first utterance while the speech worker warms up.
      }
      if(s.context&&!enhanced()&&(selected()!=='hi'||(shared&&addMic.checked)))s.context.start();
      s.preparing=true;notice('Preparing the speech model…');
      if(s.pair)await s.pair.load(demo?'en':shared&&addMic.checked?'auto':selected());
      else{
        s.engine=new Inference(note=>{if(s===session)notice(note)});
        await s.engine.request({kind:'load'});
      }
      if(s!==session)return;
      s.preparing=false;s.ready=true;origin??=performance.now();
      if(!demo&&enhanced()){
        $('contextStatus').hidden=false;
        $('contextStatus').textContent='Enhanced English sentence detection is on';
      }
      if(demo){
        notice('Reading sample audio…');
        const response=await fetch(s.pair?'./station.pcm':'./sample.pcm',{signal:(s.sample=new AbortController()).signal});
        if(!response.ok)throw Error('Sample unavailable.');
        const samples=new Float32Array(await response.arrayBuffer());
        if(session!==s)return;
        if(s.example?.state==='running'){
          const voice=s.example.createBufferSource();
          voice.buffer=s.example.createBuffer(1,samples.length,16000);
          voice.buffer.copyToChannel(samples,0);voice.connect(s.example.destination);
          notice('Playing sample audio…');
          await new Promise(resolve=>{s.finishExample=resolve;voice.onended=resolve;voice.start()});
          if(session!==s)return;
        }
        const start=elapsed();
        view();
        if(s.pair)s.pair.feed({samples,start,finish:true,source:'sample'},'en');
        else enqueue(s,{samples,start,end:start+samples.length/16000,source:'sample'});
        return;
      }
      view();listening(s);keepAwake();if(!s.pair)process(s);
      clockId=setInterval(()=>{$('liveTime').textContent=stamp(elapsed())},1000);
    }catch(e){
      if(s!==session)return;
      const why=s.preparing&&enhanced()?'Couldn’t load Enhanced English. Turn it off for the smaller speech model or try again.':s.preparing&&s.pair?'Couldn’t load English + Hindi. Check your connection or select Auto-detect for the multilingual model.':s.preparing?'Couldn’t load the model. Check your network, memory and access to Hugging Face and jsDelivr. You can still type below.':({
        NotAllowedError:shared?'Sharing was cancelled or blocked. Share a tab with audio to try again.':'Allow microphone access in browser settings or type below.',
        NotFoundError:'No available audio input. Check your device or type below.',
        NotReadableError:'Audio is unavailable. Check that your device allows capture and retry.',
        AbortError:'Audio sharing was cancelled.',
        InvalidStateError:'Open Lingua in its own tab, then start again.'
      })[e.name]||e.message||'Couldn’t start listening.';
      stop(why,true);
    }
  }
  function finishLive(){
    const s=session;
    if((!s?.pair&&!s?.pushToTalk&&!s?.native)||s.demo||!s.ready||s.paused||s.finishing){stop();return}
    // Disconnect both physical inputs immediately. Allow the last captured
    // words and outstanding translations to finish without reopening audio.
    s.finishing=true;
    stopAudio();release();
    micButtons(s);
    $('pauseLive').hidden=true;
    $('startLive').textContent='Cancel';
    for(const id of ['detectBoth','lockEnglish','lockHindi'])$(id).disabled=true;
    listening(s);
    s.finishTimer=setTimeout(()=>{if(session===s)stop('Stopped. The final words took too long to process.',true)},18000);
    if(s.native){s.capture.finish(()=>{if(session===s)stop()});return}
    for(const entry of s.capture.nodes)entry.segment.flush(elapsed(),'stop');
    s.capture.stop();
    if(s.pair)s.pair.finish(()=>{if(session===s)stop()});
    else process(s);
  }
  function stop(reason='Stopped · You can start another session.',alert=false,finishPlayback=false){
    const s=session;session=null;clearDraft();$('contextStatus').hidden=true;
    if(s)$('liveTime').textContent=stamp(elapsed());
    if(!finishPlayback){++talkToken;stopAudio()}
    if(s){
      s.finishExample?.();s.example?.close().catch(()=>{});s.sample?.abort();s.engine?.stop();s.context?.close();s.pair?.stop();s.capture?.stop();s.queue.length=0;
      clearInterval(clockId);clearTimeout(s.finishTimer);release();
      // Captions already submitted can finish translating after Stop.
    }
    view();notice(reason,alert);
  }
  function pause(){
    const s=session;
    if(!s?.ready||s.demo)return;
    s.paused=!s.paused;s.micMode=null;s.capture.pause(s.paused);
    if(s.paused){s.generation++;s.next=rows.length;s.queue=[];s.pair?.cancel();clearDraft();stopAudio();release()}else{keepAwake();if(!s.pair&&!s.native)process(s)}
    view();listening(s);
  }
  function hold(value,mode='hold'){
    const s=session;
    if(!s?.pushToTalk||!s.ready||s.paused||s.finishing)return;
    if(s.micMode&&s.micMode!==mode)return;
    s.micMode=value?mode:null;
    s.capture.hold(value);
    if(s!==session)return;
    micButtons(s);
    if(!s.processing)listening(s);
  }
  function exportRows(){
    openModal('Export transcript');
    const group=node('div','guide');
    group.append(node('p','muted','Save both languages as text, or download subtitles with the translated lines. Timing is approximate and starts with your first input.'));
    for(const kind of ['txt','srt']){
      const b=button(kind==='srt'?'Subtitles (.srt)':'Bilingual text (.txt)',null,()=>{
        const a=node('a'),file=new Blob(['\ufeff',formatTranscript(rows,kind)],{type:'text/plain;charset=utf-8'});
        a.href=URL.createObjectURL(file);a.download='Lingua-'+new Date().toISOString().slice(0,10)+'.'+kind;
        body.append(a);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);dialog.close();
      },'pill '+(kind==='txt'?'primary':'speak'));
      group.append(b);
    }
    body.append(group);
  }
  function help(){
    openModal('How to use Live');
    const g=node('div','guide muted');
    const tips=[
      ['Continuous captions','Choose English in the speaker bar. Enhanced English uses a local speech model with punctuation. Turn it off to choose a regional model if captions lag. Tap Check wording to correct a less certain line. The app watches for punctuation, stable words, short gaps and changes of sentence. Lingua waits for a complete thought. Tap Translate now to send the visible words and keep listening. Early words may change. The microphone stays open during playback, so use headphones.'],
      ['English and Hindi','Select English + Hindi and Auto for automatic switching. Choose English or हिन्दी to focus on one speaker. Only committed lines use online translation.'],
      ['Fast mic','If your browser offers this switch, you can use dictation instead of downloading models. Select the speaking language and change it when the other person replies. Your browser may process audio online.'],
      ['Face to face','Select Microphone, Auto-detect and your language. Start listening and wait for the model to load. Have the other person speak first. Pause briefly between turns. With both ways on, your reply goes to the last other language detected.'],
      ['Videos and meetings','On a desktop, select Tab or screen. In the picker, choose the YouTube or meeting tab and turn on Share audio. For Zoom or WhatsApp desktop calls, choose a screen with system audio if offered. This can include notifications and other apps. Lingua never reads the shared video.'],
      ['Replies and headphones','For calls, enable Include my microphone to translate your side from your selected language, or type your reply. Use headphones and select them as your system output. Playback stays on your device. Use Copy to send your words in chat yourself.'],
      ['Long sessions','In Settings, use Prepare on-device translation for your two languages if your browser offers it. Otherwise free online translation has a daily limit.'],
      ['Background captions','Choose Float captions and switch to your meeting. Keep Lingua open and the computer awake. Browsers can suspend capture, especially on locked phones. Use Stop to release the microphone and end sharing. Pause temporarily mutes input while retaining permission.'],
      ['Accuracy and privacy','English and English + Hindi use local Vosk speech models by Alpha Cephei. Multilingual detection uses Whisper with models from Hugging Face and software from jsDelivr. Short phrases, fast switches, and noise can confuse detection. Select a specific language or tap Edit to correct a line. Online text goes to MyMemory when local translation is unavailable. Browser speech playback may use a network service. Get everyone’s permission first.']
    ];
    for(const [title,text] of tips)g.append(node('h3','',title),node('p','',text));
    body.append(g);
  }
  for(const [id,code] of [['detectBoth','auto'],['lockEnglish','en'],['lockHindi','hi']]){
    $(id).onclick=()=>{
      if(speaker===code)return;
      if(session?.pair&&session.capture){
        for(const entry of session.capture.nodes)entry.segment.flush(elapsed());
        clearDraft();
      }
      speaker=code;
      if(session?.context&&code!=='hi'){
        if(enhanced())$('contextStatus').textContent='Enhanced English sentence detection is on';
        else{
          session.context.start();
          $('contextStatus').textContent=session.context.ready?'English sentence detection is on':'Using speech and pauses for captions.';
        }
      }
      $('contextStatus').hidden=code==='hi'||!session?.context;
      if(session?.pair&&session.ready)listening(session);
      if(session?.native){session.capture.change(code);notice('Switching to '+L[code].name+'…')}
      refresh();
    };
  }
  function chooseBrowserMic(){
    prefs.liveBrowserSpeech=fastMic.checked;
    if(bilingual())speaker=fast()?(speaker==='auto'?other():speaker):englishLink?'en':'auto';
    save();refresh();notice();
  }
  fastMic.onchange=chooseBrowserMic;
  $('choosePhoneMic').onclick=()=>{
    if(session||!Native||shared||!paired())return;
    prefs.spoken='en-hi';
    spoken.value='en-hi';
    fastMic.checked=true;
    chooseBrowserMic();
    start();
  };
  pushToTalk.onchange=()=>{
    prefs.livePushToTalk=pushToTalk.checked;
    save();refresh();notice();
  };
  holdMic.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    e.preventDefault();
    holdMic.focus({preventScroll:true});
    holdMic.setPointerCapture(e.pointerId);
    hold(true);
  };
  holdMic.onpointerup=holdMic.onpointercancel=holdMic.onlostpointercapture=()=>hold(false);
  holdMic.onkeydown=holdMic.onkeyup=e=>{
    if(e.key!==' '&&e.key!=='Enter')return;
    e.preventDefault();
    if(!e.repeat)hold(e.type==='keydown');
  };
  holdMic.onclick=e=>{if(e.detail===0)hold(!session?.capture?.held)};
  holdMic.onblur=()=>hold(false);
  holdMic.oncontextmenu=e=>e.preventDefault();
  tapMic.onclick=()=>hold(session?.micMode!=='tap','tap');
  const muteWhenAway=()=>{if(session?.micMode)hold(false,session.micMode)};
  // Native microphone permission prompts can blur the page while a tap turn starts.
  window.addEventListener('blur',()=>{if(session?.micMode==='hold')hold(false)});
  $('room').onclick=()=>{shared=false;refresh();notice()};
  $('shared').onclick=()=>{if(fast())speaker='auto';shared=true;refresh();notice()};
  home.onchange=()=>{if(bilingual()&&!['en','hi'].includes(home.value))prefs.spoken='auto';setHome(home.value);partner=partnerDefault();refresh()};
  spoken.onchange=()=>{
    speaker='auto';prefs.spoken=spoken.value;
    if(bilingual()&&!paired())setHome('hi');
    save();refresh();
  };
  both.onchange=()=>{prefs.both=both.checked;save();refresh()};
  addMic.onchange=refresh;
  aloud.onchange=()=>{prefs.aloud=aloud.checked;save();$('headphoneHint').hidden=!aloud.checked;if(session)session.next=rows.length;if(!aloud.checked){++talkToken;stopAudio()}};
  $('popout').onclick=float;$('howLive').onclick=help;
  $('startLive').onclick=()=>session?finishLive():start();
  $('pauseLive').onclick=pause;
  $('liveCopy').onclick=()=>copy(formatTranscript(rows));$('liveSave').onclick=exportRows;
  $('liveClear').onclick=()=>confirmClear('Clear live captions?','This removes the live transcript from this tab.','Clear captions',()=>{
    rows=[];origin=null;partner=partnerDefault();$('liveTime').textContent='00:00';stopAudio();refresh();notice();
  });
  $('translateLive').onclick=send;
  typed.oninput=()=>{typed.style.height='auto';typed.style.height=Math.min(typed.scrollHeight,98)+'px'};
  typed.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send()}};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)muteWhenAway();else keepAwake()});
  window.addEventListener('pagehide',()=>{stop();closeFloat()});
  refresh();view();notice();
  return {refresh,stop,closeFloat,running:()=>!!session};
}
