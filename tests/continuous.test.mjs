import test from 'node:test';
import assert from 'node:assert/strict';
import {SentenceStream} from '../dist/sentences.js';
import {Dictation} from '../dist/dictation.js';
import {PairEngine} from '../dist/pair.js';
import {Segmenter} from '../dist/segment.js';

test('punctuation distinguishes titles and decimals from sentence endings',()=>{
  const s=new SentenceStream();
  assert.deepEqual(s.update('Dr. Roy paid 3.50 dollars. Did you get it? The next'),
    {segments:['Dr. Roy paid 3.50 dollars.','Did you get it?'],tail:'The next'});
  assert.deepEqual(s.update('Dr. Roy paid 3.50 dollars. Did you get it? The next train is here.',true),
    {segments:['The next train is here.'],tail:''});
  assert.deepEqual(s.update('मैं घर पर हूँ। आप कहाँ हैं?',true).segments,['मैं घर पर हूँ।','आप कहाँ हैं?']);
});

test('a running unpunctuated transcript sends each completed thought once',()=>{
  const s=new SentenceStream();
  const parts=['my name is vijay','i am from delhi','where is the station','i need a taxi'];
  let text='';
  const completed=[];
  for(const p of parts){
    text=(text+' '+p).trim();
    const {segments,tail}=s.update(text);
    completed.push(...segments);
    assert.equal(tail,p);
  }
  assert.deepEqual(completed,parts.slice(0,3));
  assert.deepEqual(s.update(text,true).segments,parts.slice(-1));
  assert.deepEqual(s.update('do you know where i can find the bus',true).segments,
    ['do you know where i can find the bus']);
});

test('a revised prefix does not repeat the last word of a previous caption',()=>{
  const s=new SentenceStream();
  s.update('we visited old city yesterday');
  assert.deepEqual(s.update('we visited old city yesterday i want').segments,['we visited old city yesterday']);
  assert.deepEqual(s.update('we visited the old city yesterday i want some tea',true).segments,['i want some tea']);
});

test('one uninterrupted sentence stays together past the former word cutoff',()=>{
  const s=new SentenceStream();
  const words='every morning maria walks past several small shops near central park carrying a bag full of books for students attending classes nearby'.split(' ');
  const done=[];
  for(let i=1;i<=words.length;i++){
    const {segments}=s.update(words.slice(0,i).join(' '));
    done.push(...segments);
  }
  assert.deepEqual(done,[]);
  done.push(...s.update(words.join(' '),true).segments);
  assert.equal(done.join(' '),words.join(' '));
});

test('Fast mic commits before isFinal, accepts mixed slots and ignores replayed results',()=>{
  let rec;
  const lines=[],drafts=[];
  class Browser {start(){rec=this;this.onstart()} abort(){}}
  const dict=new Dictation({Recognition:Browser,code:'en',englishLocale:'en-US',clock:()=>2,
    ready(){},fail:assert.fail,draft:(i,text)=>drafts.push(text),final:(text,code)=>lines.push([text,code])});
  const result=(text,isFinal=false)=>Object.assign([{transcript:text}],{isFinal});
  dict.start();assert.equal(rec.lang,'en-US');
  rec.onresult({results:[result('good morning')]});
  rec.onresult({results:[result('good morning'),result('how are you')]});
  assert.deepEqual(lines,[['good morning','en']]);
  assert.equal(drafts.at(-1),'how are you');
  rec.onresult({results:[result('good morning',true),result('how are you'),result('can you help me')]});
  const end=[result('good morning',true),result('how are you',true),result('can you help me',true)];
  rec.onresult({results:end});rec.onresult({results:end});
  assert.deepEqual(lines.map(x=>x[0]),['good morning','how are you','can you help me']);
  dict.stop();
});

test('releasing while mic permission is pending stops recognition when it opens',()=>{
  let rec,opened=0,stopCalls=0;
  class Browser {
    start(){rec=this}
    stop(){
      stopCalls++;
      if(!this.open)throw new DOMException('Pending permission','InvalidStateError');
      this.onerror({error:'aborted'});this.onend();
    }
    abort(){}
  }
  const dict=new Dictation({Recognition:Browser,code:'en',clock:()=>0,pushToTalk:true,
    ready(){opened++},fail:assert.fail,draft(){},final:assert.fail});
  dict.hold(true);
  dict.hold(false);
  assert.equal(stopCalls,1);
  rec.open=true;rec.onstart();
  assert.equal(stopCalls,2);
  assert.equal(dict.rec,null);
  assert.equal(dict.listening,false);
  assert.equal(opened,0);
  dict.stop();
});

test('one decoder can translate while the microphone continues streaming the next sentence',async t=>{
  const workers=[],lines=[],drafts=[],finished=[];
  const original=globalThis.Worker;
  t.after(()=>{if(original)globalThis.Worker=original;else delete globalThis.Worker});
  globalThis.Worker=class {
    constructor(){workers.push(this);this.received=0}
    postMessage(m){
      if(m.code){this.code=m.code;this.emit({kind:'ready'})}
      else this.received+=m.samples.length;
    }
    emit(data){this.onmessage({data})}
    terminate(){}
  };
  const e=new PairEngine({englishModel:'in',notice(){},fail:assert.fail,draft:(item,b)=>drafts.push(b.text),
    line:(item,b)=>{lines.push(b.text);return new Promise(()=>{})},complete:item=>finished.push(item.key)});
  await e.load('en');
  assert.deepEqual(workers.map(w=>w.code),['in']);
  const s=new Segmenter(assert.fail,f=>e.feed({...f,source:'mic'},'en'));
  const frames=n=>{for(let j=0;j<n;j++)s.push(new Float32Array(320).fill(.05),j*.02)};
  const event=(text,kind='draft')=>workers[0].emit({kind,key:1,text});
  frames(150);
  event('good morning');event('good morning how are you');
  assert.deepEqual(lines,['good morning']);
  assert.deepEqual(finished,[]);
  assert.equal(drafts.at(-1),'how are you');
  const count=workers[0].received;
  frames(300);
  assert.ok(workers[0].received>count);
  event('good morning how are you today i am');
  event('good morning how are you today i am travelling');
  assert.deepEqual(lines,['good morning','how are you today']);
  assert.deepEqual(finished,[]);
  s.flush(9);
  event('good morning how are you today i am travelling home','final');
  assert.deepEqual(lines,['good morning','how are you today','i am travelling home']);
  assert.deepEqual(finished,[1]);
  e.stop();
});
