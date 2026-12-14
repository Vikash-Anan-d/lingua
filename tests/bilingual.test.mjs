import test from 'node:test';
import assert from 'node:assert/strict';
import {choose,PairEngine} from '../dist/pair.js';
import {Dictation} from '../dist/dictation.js';
import {chooseLanguage,normalizeSpeech} from '../dist/routing.js';
import {Segmenter} from '../dist/segment.js';
import {readFileSync} from 'node:fs';

test('quiet voices keep streaming across a 400 ms hesitation and finish after a full pause',()=>{
  const chunks=[],frames=[];
  const s=new Segmenter(c=>chunks.push(c),f=>frames.push(f));
  for(let n=0;n<70;n++)s.push(new Float32Array(320).fill(n<50?.002:0),n*.02);
  assert.ok(frames.length>=5);
  assert.equal(frames.some(f=>f.finish),false);
  for(let n=70;n<125;n++)s.push(new Float32Array(320).fill(n<88?.002:0),n*.02);
  assert.equal(frames.filter(f=>f.finish).length,1);
  assert.equal(frames.at(-1).reason,'pause');
  assert.ok(frames[0].samples.length<=320*12);
  assert.equal(frames.at(-1).finish,true);
  assert.equal(chunks.length,0);
  assert.equal(s.audio.length,0);
});
test('English and Hindi candidate scoring for contrasting sentence pairs',()=>{
  const entry=(code,text,conf)=>({code,text,words:text.split(' ').map(()=>({conf,start:0,end:.3}))});
  for(const [en,hi,a,b,expect] of [
    ['where is the station','मैं स्टेशन',.8,.94,'en'],
    ['now most the op guess he he','नमस्ते आप कैसे हैं',.9,.8,'hi'],
    ['which he adds village on a hey','मुझे आज दिल्ली जाना है',.65,.96,'hi'],
    ['station the hi','स्टेशन कहा है',.64,.8,'hi'],
    ['good morning can you help me find the train station please','दिनों न्यूयॉर्क में फाइंड ट्रेन स्टेशन पर',1,.8,'en'],
    ['how are you today','और यू',.87,.9,'en'],
    ['yeah maybe mother goose that be','क्या आप मेरी मदद कर सकते हैं',.88,.99,'hi']
  ])assert.equal(choose([entry('en',en,a),entry('hi',hi,b)]).code,expect);
  assert.equal(choose([]),undefined);
});
test('shared and microphone results stay ordered, speaker selection and cancellation discard unfinished drafts',async()=>{
  let workers={},rows=[],drafts=[];
  globalThis.Worker=class{
    postMessage(m){
      if(m.code){workers[m.code]=this;this.emit({kind:'ready'})}
      else if(m.cancel)this.cancel=m.key;
      else this.last=m.key;
    }
    emit(data){this.onmessage({data})}
    terminate(){this.stopped=true}
  };
  const engine=new PairEngine({notice(){},draft:(i,b)=>drafts.push(b.text),complete:(i,b)=>rows.push(b.text),fail:assert.fail});
  try{
    await engine.load();
    const frame={samples:new Float32Array(320),start:0,finish:true};
    engine.feed({...frame,source:'mic'});
    engine.feed({...frame,source:'screen'},'en');
    workers.en.emit({kind:'draft',key:1,text:'good'});
    workers.en.emit({kind:'final',key:2,text:'second'});
    assert.deepEqual(rows,[]);assert.deepEqual(drafts,['good']);
    workers.en.emit({kind:'final',key:1,text:'good morning',words:[{conf:.99},{conf:.99}]});
    assert.deepEqual(rows,['good morning','second']);
    engine.feed({...frame,finish:false,source:'mic'},'hi');
    assert.equal(workers.hi.last,3);assert.equal(workers.en.last,2);
    engine.cancel();assert.equal(workers.hi.cancel,3);
    workers.hi.emit({kind:'final',key:3,text:'late'});
    assert.equal(rows.length,2);
    engine.stop();assert.ok(workers.hi.stopped&&workers.en.stopped);
  }finally{delete globalThis.Worker}
});
test('dictation shows partials, commits once, switches English to Hindi and ignores stale events',async()=>{
  let rec,finals=[],drafts=[];
  class Fake {start(){rec=this;this.onstart()}abort(){this.onend()} words(text,isFinal){
    this.onresult({results:[Object.assign([{transcript:text}],{isFinal})]})
  }}
  const d=new Dictation({Recognition:Fake,code:'en',clock:()=>2,ready(){},fail:assert.fail,
    draft:(i,text)=>drafts.push(text),final:(text,source)=>finals.push([text,source])});
  d.start();assert.equal(rec.lang,'en-IN');
  rec.words('Good',false);assert.equal(drafts.at(-1),'Good');
  rec.words('Good morning',true);rec.words('Good morning',true);
  const old=rec;d.change('hi');d.start();assert.equal(rec.lang,'hi-IN');
  old.words('late',true);rec.words('आप कैसे हैं',true);
  d.pause(true);rec.words('late',true);d.stop();
  assert.deepEqual(finals,[['Good morning','en'],['आप कैसे हैं','hi']]);
});
test('the multilingual recognizer preserves language and scales low volume signals',()=>{
  assert.equal(chooseLanguage([['en',0],['fr',1]],[.3,.99],false).source,'fr');
  assert.ok(normalizeSpeech(new Float32Array([.01]))[0]>.1);
});
