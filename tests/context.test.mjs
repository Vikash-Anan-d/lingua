import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadModel} from '../dist/context/infer.js';
import {ContextReader} from '../dist/context.js';
import {SentenceStream} from '../dist/sentences.js';
import {PairEngine} from '../dist/pair.js';
import {Dictation} from '../dist/dictation.js';

// Each vertical bar is an expected break, removed before running inference.
const samples=[
'can you tell me where i can find a bus to the airport|i need to leave early tomorrow',
'i am going to delhi tomorrow morning|i will call you when i get there',
'when i reached the station the train had already left so i decided to take a bus',
'the reason i called you today is that i wanted to know if you could help me find my keys',
'if you are coming to the office tomorrow please bring the file that i left on your desk',
'i wanted to ask you if you know what time the next train leaves',
'could you please check whether the package i ordered last week has arrived',
'i think we should go to the station tomorrow morning because the train leaves early|can you book two tickets for me',
'i am learning english because i want to speak to people from different countries',
'we have to finish the report by tomorrow afternoon|can you send me the numbers today',
'my name is vikash|i live in india|what is your name',
'i need a ticket to mumbai|how much does it cost',
'there is a problem with the internet connection|could you please restart the router',
'please let me know when you arrive at the airport so that i can come and pick you up',
'i was wondering if you could tell me how to get to the nearest metro station',
'do you remember where we parked the car|i cannot find it anywhere',
'i told him that i would call him as soon as i got home',
'while i was speaking to my friend on the phone i heard someone knock at the door',
'i think you should wait until the meeting is over before you make a decision',
'the hotel is near the railway station|breakfast is included in the price',
'where is the station|can you help me find it',
'i know what you mean but i do not agree with you',
'the meeting starts at ten in the morning|please make sure you arrive on time',
'i will pay you when i receive my salary at the end of this month'
];
test('on-device model segments 24 unpunctuated transcripts revealed one word at a time',async t=>{
  t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(url)));
  const detect=await loadModel();
  for(const sample of samples){
    const words=sample.replaceAll('|',' ').split(' '),stream=new SentenceStream(),lines=[];
    let marks;
    for(let i=1;i<=words.length;i++){
      const text=words.slice(0,i).join(' ');
      marks=i<3?null:await detect(text);
      lines.push(...stream.update(text,false,marks).segments);
    }
    assert.deepEqual(lines,sample.split('|').slice(0,-1),sample);
    lines.push(...stream.update(words.join(' '),true,marks).segments);
    assert.deepEqual(lines,sample.split('|'),sample);
  }
});

test('manual translation commits the current draft once and recording continues',()=>{
  const s=new SentenceStream();
  s.update('could you send it');
  assert.equal(s.commit(),'could you send it');
  assert.equal(s.commit(),'');
  assert.deepEqual(s.update('could you send it tomorrow at noon',true).segments,['tomorrow at noon']);
});

test('acoustic window carries its incomplete sentence into the next recognition result',async t=>{
  let worker;
  const original=globalThis.Worker;
  t.after(()=>{if(original)globalThis.Worker=original;else delete globalThis.Worker});
  globalThis.Worker=class{
    constructor(){worker=this}
    postMessage(m){if(m.code)this.onmessage({data:{kind:'ready'}})}
    end(key,text){this.onmessage({data:{kind:'final',key,text}})}
    terminate(){}
  };
  const rows=[];
  const pair=new PairEngine({notice(){},draft(){},line:(a,b)=>rows.push(b.text),complete(){},fail:assert.fail});
  await pair.load('en');
  const add=(key,reason,text)=>{
    pair.feed({source:'mic',start:key,samples:new Float32Array(16000),finish:true,reason},'en');
    worker.end(key,text);
  };
  add(1,'window','i need to go to the');
  assert.deepEqual(rows,[]);
  add(2,'pause','airport tomorrow');
  assert.deepEqual(rows,['i need to go to the airport tomorrow']);
  add(3,'pause','i want to');
  add(4,'pause','buy two tickets');
  assert.deepEqual(rows,['i need to go to the airport tomorrow','i want to buy two tickets']);
  pair.stop();
});

test('Fast mic joins consecutive final browser slots and does not repeat manually translated words',()=>{
  let rec;
  class Speech {start(){rec=this;this.onstart()}abort(){}}
  const lines=[],context=new ContextReader(()=>{});
  const dict=new Dictation({Recognition:Speech,context,code:'en',clock:()=>2,ready(){},fail:assert.fail,
    draft(){},final:t=>lines.push(t)});
  const slot=text=>Object.assign([{transcript:text}],{isFinal:true});
  const a=slot('can you tell me'),b=slot('where i can buy a ticket'),c=slot('thank you.');
  dict.start();rec.onresult({results:[a]});rec.onresult({results:[a,b]});
  assert.deepEqual(lines,[]);
  dict.commit();
  rec.onresult({results:[a,b,c]});
  dict.stop();context.close();
  assert.deepEqual(lines,['can you tell me where i can buy a ticket','thank you.']);
});

test('a transient sentence prediction cannot detach a verb from its object',()=>{
  const s=new SentenceStream();
  const text='i need to buy a ticket can you help me';
  const markers=text.split(' ').map((w,i)=>({mark:[3,5].includes(i)?2:0,p:1}));
  s.update(text,false,markers);
  assert.deepEqual(s.update(text,false,markers),{segments:['i need to buy a ticket'],tail:'can you help me'});
  assert.deepEqual(s.update(text,true,markers).segments,['can you help me']);
});

test('an in-flight context check can coalesce drafts but never drop a finalized caption',()=>{
  const reader=new ContextReader(()=>{});
  const results=[],sent=[];
  reader.worker={postMessage:msg=>sent.push(msg.text),terminate(){}};
  reader.ready=true;
  for(const [text,tag] of [['can you tell','draft'],['can you tell me','draft'],['can you tell me where','draft'],['can you tell me where it is',null]]){
    reader.submit(()=>text,tag,()=>results.push(text));
  }
  assert.equal(sent.length,1);
  reader.complete([]);reader.complete([]);reader.complete([]);reader.close();
  assert.deepEqual(results,['can you tell','can you tell me where','can you tell me where it is']);
  assert.deepEqual(results,sent);
});
