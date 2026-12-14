import {languages as L} from './phrases.js';
import {detectText,direction,stamp,formatTranscript,clues} from './detect.js';
import {interpret} from './engine.js';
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
  languages(spoken,true);languages(home);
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
  function refresh(){
    if(!L[prefs.home])prefs.home='hi';
    home.value=prefs.home;
    if(!session){
      spoken.value=L[prefs.spoken]?prefs.spoken:'auto';
      both.checked=prefs.both??true;
      aloud.checked=prefs.aloud??false;
    }
    if(!partner||partner===prefs.home)partner=partnerDefault();
    if(shared&&spoken.value!=='auto'&&spoken.value!==prefs.home)partner=spoken.value;
    $('room').setAttribute('aria-pressed',!shared);$('shared').setAttribute('aria-pressed',shared);
    $('sourceHint').textContent=shared?'Choose your meeting or video tab and enable Share audio. For a desktop app, use a screen with system audio.':'Speak naturally, one person at a time. Pause briefly between speakers.';
    $('bothLabel').hidden=shared||spoken.value!=='auto';$('addMicLabel').hidden=!shared;
    const two=shared?addMic.checked:both.checked&&spoken.value==='auto';
    $('directionHint').hidden=false;
    $('directionHint').textContent=two?'Replies in '+L[prefs.home].name+' go to '+L[partner].name+' until a different language is detected.':shared?'You can type a reply below. Audio plays on your device only.':'Captions appear in '+L[prefs.home].name+'.';
    $('notice').textContent='Get permission before interpreting others. Speech runs on-device after the initial model download (about 65 MB). '+(prefs.allowOnline?'Online translations send text to MyMemory. ':'Online text translation is off. ')+'Live transcripts stay in this tab. Keep it open and your device awake.';
    if(!session)$('startLive').innerHTML=icon(shared?'monitor':'wave')+(shared?'Share audio':'Start listening');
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
      node('p','',session?.demo?'Detecting and translating a recorded example on your device.':running?'Translated text appears after a short pause.':'Start a session or type below. Each line shows the original words and the translation.'));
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
    studio.classList.toggle('isRunning',!!s?.ready&&!s.paused);
    $('startLive').classList.toggle('stopLive',!!s);
    $('startLive').innerHTML=s?icon('stop')+'Stop':icon(shared?'monitor':'wave')+(shared?'Share audio':'Start listening');
    $('pauseLive').hidden=!s?.ready||s.demo;
    $('pauseLive').innerHTML=s?.paused?icon('play')+'Resume':icon('pause')+'Pause';
    if(!rows.length)empty();tools();paintFloat();
  }
  function paintFloat(){
    if(!floating||floating.closed)return;
    const d=floating.document,r=rows.at(-1);
    d.getElementById('original').textContent=r?.text||'Lingua';
    d.getElementById('caption').textContent=r?.answer||r?.error||(!r?'Waiting for speech…':'Translating…');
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
  function speak(r,b,automatic=false){
    if(!r.answer||dialog.open)return;
    const token=++talkToken;
    const s=session;
    s?.capture?.mutePlayback(true);
    read(r.answer,r.to,b,ok=>{
      setTimeout(()=>{if(token===talkToken)s?.capture?.mutePlayback(false)},280);
      if(!ok&&automatic&&session===s&&aloud.checked&&token===talkToken){
        // Text continues even on devices with no matching voice.
        aloud.checked=false;prefs.aloud=false;save();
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
    if(!r.pending)meta.append(button('Edit',null,()=>edit(r),'edit'));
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
      dialog.close();r.from=from.value;r.to=to.value;r.text=field.value.trim();
      if(r.from!==prefs.home)partner=r.from;
      refresh();translateRow(r,false);
    },'primary pill');
    form.append(labels,field,submit);body.append(form);
  }
  async function translateRow(r,play){
    r.answer='';r.error='';r.pending=true;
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
    if(play&&r.answer&&aloud.checked&&r.from!==r.to&&!session?.paused&&!studio.hidden)speak(r,r.play,true);
  }
  async function add(text,code,start,end,source){
    const duplex=source==='screen'?false:shared?(source==='typed'||addMic.checked):(both.checked&&spoken.value==='auto');
    const way=direction(code,prefs.home,partner,duplex);
    if(way)partner=way.partner;
    const r={text,from:way?.from,to:way?.to||prefs.home,start,end,source,dom:node('article','capItem')};
    if(!rows.length)stream.replaceChildren();
    rows.push(r);stream.append(r.dom);
    $('liveTime').textContent=stamp(elapsed());
    refresh();await translateRow(r,true);
  }
  async function send(){
    const text=typed.value.trim();if(!text){typed.focus();return}
    typed.value='';typed.style.height='';if(!session)notice();
    origin??=performance.now();
    const at=elapsed();
    const guess=spoken.value!=='auto'&&!shared?spoken.value:'';
    const run=async()=>{
      const code=guess||await detectText(text,'');
      await add(text,code,at,at+2.3,'typed');
    };
    serial=serial.then(run,run);await serial;
  }
  async function keepAwake(){
    if(!session||session.demo||session.paused||document.hidden||wake)return;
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
    if(s.paused)notice('Paused · Resume to listen again');
    else if(s.overrun)notice('Audio is arriving too fast. Some speech was skipped. Try closing other apps.',true);
    else if(s.queue.length)notice('Transcribing · '+s.queue.length+' waiting');
    else notice(shared?'Listening to shared audio…':'Listening for speech…');
  }
  async function process(s){
    if(s.processing||s.paused||s!==session)return;
    s.processing=true;
    try{
      while(s.queue.length&&session===s&&!s.paused){
        const clip=s.queue.shift();
        notice('Transcribing'+(s.demo?' the sample':s.queue.length?' · '+s.queue.length+' waiting':'')+'…');
        const manual=shared&&clip.source==='mic'?prefs.home:spoken.value;
        const result=await s.engine.request({kind:'listen',samples:clip.samples,language:s.demo?'auto':manual});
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
        await add(text,code,clip.start,clip.end,clip.source);
      }
      if(s!==session)return;
      if(s.demo){
        const success=rows.length>s.initial;
        stop(success?'Sample complete · No microphone used':'No words detected in this sample.',!success,true);
      }else listening(s);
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
    const s={demo,ready:false,paused:false,queue:[],initial:rows.length};session=s;
    view();
    try{
      if(demo&&globalThis.AudioContext){
        try{
          s.example=new AudioContext();
          s.example.resume().catch(()=>{});
        }catch{}
      }
      if(!demo){
        notice(shared?'Choose a tab or screen and include audio.':'Allow microphone access to start.');
        s.capture=new Capture({clock:elapsed,chunk:c=>{if(s.ready)enqueue(s,c)},
          level:energy=>{
            if(s!==session||!s.ready||performance.now()-levelAt<85)return;
            levelAt=performance.now();$('level').style.setProperty('--vol',Math.min(6,1+energy*100)+'px');
          },end:reason=>{if(s===session)stop(reason)}});
        await s.capture.start(shared,addMic.checked);
        if(s!==session)return;
        s.capture.pause(true);
      }
      s.preparing=true;notice('Preparing the speech model…');
      s.engine=new Inference(note=>{if(s===session)notice(note)});
      await s.engine.request({kind:'load'});
      if(s!==session)return;
      s.preparing=false;s.ready=true;origin??=performance.now();
      if(demo){
        notice('Reading sample audio…');
        const response=await fetch('./sample.pcm',{signal:(s.sample=new AbortController()).signal});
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
        view();enqueue(s,{samples,start,end:start+samples.length/16000,source:'sample'});
        return;
      }
      s.capture.pause(false);view();listening(s);keepAwake();
      clockId=setInterval(()=>{$('liveTime').textContent=stamp(elapsed())},1000);
    }catch(e){
      if(s!==session)return;
      const why=s.preparing?'Couldn’t load the model. Check your network, memory and access to Hugging Face and jsDelivr. You can still type below.':({
        NotAllowedError:shared?'Sharing was cancelled or blocked. Share a tab with audio to try again.':'Allow microphone access in browser settings or type below.',
        NotFoundError:'No available audio input. Check your device or type below.',
        NotReadableError:'Audio is unavailable. Check that your device allows capture and retry.',
        AbortError:'Audio sharing was cancelled.',
        InvalidStateError:'Open Lingua in its own tab, then start again.'
      })[e.name]||e.message||'Couldn’t start listening.';
      stop(why,true);
    }
  }
  function stop(reason='Stopped · You can start another session.',alert=false,finishPlayback=false){
    const s=session;session=null;
    if(s)$('liveTime').textContent=stamp(elapsed());
    if(!finishPlayback){++talkToken;stopAudio()}
    if(s){
      s.finishExample?.();s.example?.close().catch(()=>{});s.sample?.abort();s.engine?.stop();s.capture?.stop();s.queue.length=0;
      clearInterval(clockId);release();
      if(!finishPlayback)for(const job of textJobs)job.abort();
    }
    view();notice(reason,alert);
  }
  function pause(){
    const s=session;
    if(!s?.ready||s.demo)return;
    s.paused=!s.paused;s.capture.pause(s.paused);
    if(s.paused){stopAudio();release()}else{keepAwake();process(s)}
    view();listening(s);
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
      ['Face to face','Select Microphone, Auto-detect and your language. Start listening and wait for the model to load. Have the other person speak first. Pause briefly between turns. With both ways on, your reply goes to the last other language detected.'],
      ['Videos and meetings','On a desktop, select Tab or screen. In the picker, choose the YouTube or meeting tab and turn on Share audio. For Zoom or WhatsApp desktop calls, choose a screen with system audio if offered. This can include notifications and other apps. Lingua never reads the shared video.'],
      ['Replies and headphones','For calls, enable Include my microphone to translate your side from your selected language, or type your reply. Use headphones and select them as your system output. Playback stays on your device. Use Copy to send your words in chat yourself.'],
      ['Long sessions','In Settings, use Prepare on-device translation for your two languages if your browser offers it. Otherwise free online translation has a daily limit.'],
      ['Background captions','Choose Float captions and switch to your meeting. Keep Lingua open and the computer awake. Browsers can suspend capture, especially on locked phones. Use Stop to release the microphone and end sharing. Pause temporarily mutes input while retaining permission.'],
      ['Accuracy and privacy','Audio is transcribed locally with Whisper after downloading the model from Hugging Face and runtime from jsDelivr. Short phrases, fast switches, and noise can confuse detection. Select a specific language or tap Edit to correct a line. Online text goes to MyMemory when local translation is unavailable. Browser speech playback may use a network service. Get everyone’s permission first.']
    ];
    for(const [title,text] of tips)g.append(node('h3','',title),node('p','',text));
    body.append(g);
  }
  $('room').onclick=()=>{shared=false;refresh();notice()};
  $('shared').onclick=()=>{shared=true;refresh();notice()};
  home.onchange=()=>{setHome(home.value);partner=partnerDefault();refresh()};
  spoken.onchange=()=>{prefs.spoken=spoken.value;save();refresh()};
  both.onchange=()=>{prefs.both=both.checked;save();refresh()};
  addMic.onchange=refresh;
  aloud.onchange=()=>{prefs.aloud=aloud.checked;save();if(!aloud.checked){++talkToken;stopAudio();session?.capture?.mutePlayback(false)}};
  $('popout').onclick=float;$('howLive').onclick=help;
  $('startLive').onclick=()=>session?stop():start();
  $('pauseLive').onclick=pause;
  $('liveCopy').onclick=()=>copy(formatTranscript(rows));$('liveSave').onclick=exportRows;
  $('liveClear').onclick=()=>confirmClear('Clear live captions?','This removes the live transcript from this tab.','Clear captions',()=>{
    rows=[];origin=null;partner=partnerDefault();$('liveTime').textContent='00:00';stopAudio();refresh();notice();
  });
  $('translateLive').onclick=send;
  typed.oninput=()=>{typed.style.height='auto';typed.style.height=Math.min(typed.scrollHeight,98)+'px'};
  typed.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send()}};
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)keepAwake()});
  window.addEventListener('pagehide',()=>{stop();closeFloat()});
  refresh();view();notice();
  return {refresh,stop,closeFloat,running:()=>!!session};
}
