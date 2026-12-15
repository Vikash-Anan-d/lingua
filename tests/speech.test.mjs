// Simulate the Web Speech API to check event handling independently of hardware.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
class Widget{
  children=[];value='';style={};textContent='';
  classList={add(){},remove(){},toggle(){}};
  setAttribute(k,v){this[k]=v}
  addEventListener(){}
  append(...items){
    for(const item of items)if(item instanceof Widget)item.parent=this;
    this.children.push(...items)
  }
  add(item){this.append(item)}
  replaceChildren(...items){this.children=items}
  remove(){this.parent.children=this.parent.children.filter(item=>item!==this)}
  querySelector(){return new Widget()}
  focus(){}
  get lastElementChild(){return this.children.at(-1)}
}
const markup=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const nodes=Object.fromEntries(Array.from(markup.matchAll(/ id="([^"]+)"/g),m=>[m[1],new Widget()]));
globalThis.document={getElementById:id=>nodes[id],createElement:()=>new Widget(),querySelectorAll:()=>[],addEventListener(){}};
const memory=new Map();
Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)},configurable:true});
let mic,spoken;
class Recognition{
  start(){mic=this;this.onstart()}
  abort(){this.onend()}
  stop(){this.onend()}
  words(transcript,isFinal=true){
    const result=Object.assign([{transcript}],{isFinal});
    this.onresult({results:[result]});
    if(isFinal)this.onend();
  }
}
globalThis.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
globalThis.window={addEventListener(){},SpeechRecognition:Recognition,SpeechSynthesisUtterance,speechSynthesis:{
  getVoices:()=>[{lang:'hi-IN'},{lang:'en-US'}],
  speak:u=>{spoken=u;u.onstart();u.onend()},cancel(){}
}};
globalThis.fetch=async()=>{throw Error('Unit tests never contact a live service')};
const settle=()=>new Promise(r=>setImmediate(r));
await import('../dist/app.js');
test('simulated speech, editable text, translation, playback, denied access and bilingual conversation',async()=>{
  nodes.speak.onclick();assert.equal(mic.lang,'en-US');
  mic.words('Hello',false);assert.equal(nodes.input.value,'Hello');
  mic.words('Hello, how are you?');await settle();
  assert.equal(nodes.input.readOnly,false);
  assert.equal(nodes.input.value,'Hello, how are you?');
  assert.equal(nodes.output.textContent,'नमस्ते, आप कैसे हैं?');
  nodes.listen.onclick();assert.equal(spoken.text,'नमस्ते, आप कैसे हैं?');assert.equal(spoken.lang,'hi-IN');
  nodes.speak.onclick();mic.onerror({error:'not-allowed'});
  assert.match(nodes.status.children[0].textContent,/denied/);
  assert.equal(nodes.input.value,'Hello, how are you?');
  nodes.dual.onclick();nodes.mic1.onclick();assert.equal(mic.lang,'hi-IN');
  mic.words('धन्यवाद');await settle();
  assert.equal(nodes.chatlog.children[0].children[1].textContent,'Thank you!');
  assert.equal(nodes.message.lang,'en');
  nodes.mic0.onclick();mic.words('Good night!');await settle();
  assert.equal(nodes.chatlog.children[1].children[1].textContent,'शुभ रात्रि!');
  assert.equal(nodes.message.lang,'hi');
});
test('Live defaults to muted turns and lets the user approve, discard, or bypass review',async()=>{
  globalThis.Option=class{constructor(text,value){Object.assign(this,{text,value})}};
  globalThis.location={search:''};
  const {createLive}=await import('../dist/live.js');
  const prefs={home:'en',spoken:'en-hi',allowOnline:false};
  const live=createLive({prefs,save(){},getPair:()=>['hi','en'],setHome(){},stopAudio(){}});
  try{
    assert.equal(nodes.reviewLive.checked,true);
    assert.equal(nodes.pushToTalk.checked,true);
    nodes.pushToTalk.checked=false;
    nodes.pushToTalk.onchange();
    assert.equal(prefs.livePushToTalk,false);
    nodes.fastMic.checked=true;
    nodes.fastMic.onchange();
    nodes.lockHindi.onclick();
    nodes.startLive.onclick();
    assert.equal(mic.lang,'hi-IN');
    const first=Object.assign([{transcript:'धन्यवाद!'}],{isFinal:true});
    const background=Object.assign([{transcript:'यह पीछे की आवाज़ है।'}],{isFinal:true});
    mic.onresult({results:[first,background]});
    await settle();
    const row=nodes.stream.children[0];
    const discarded=nodes.stream.children[1];
    assert.match(discarded.children[2].textContent,/Review the caption/);
    discarded.children[0].children.find(child=>child.textContent==='Discard').onclick();
    assert.equal(nodes.stream.children.length,1);
    assert.equal(row.children[1].textContent,'धन्यवाद!');
    assert.match(row.children[2].textContent,/Review the caption/);
    const translate=row.children[0].children.find(child=>child.textContent==='Translate');
    assert.ok(translate);
    await translate.onclick();
    assert.equal(row.children[2].textContent,'Thank you!');
    nodes.reviewLive.checked=false;
    nodes.reviewLive.onchange();
    assert.equal(prefs.liveReview,false);
    const automatic=Object.assign([{transcript:'धन्यवाद!'}],{isFinal:true});
    mic.onresult({results:[first,background,automatic]});
    await settle();
    assert.equal(nodes.stream.children[1].children[2].textContent,'Thank you!');
  }finally{
    live.stop();
    delete globalThis.Option;
    delete globalThis.location;
  }
});
