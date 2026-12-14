import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {cleanPass,loadEnglish} from '../dist/english/decode.js';
import {Segmenter} from '../dist/segment.js';
import {SentenceStream,pauseCompletes} from '../dist/sentences.js';
import {PairEngine} from '../dist/pair.js';
import {lookup} from '../dist/phrases.js';

test('unfinished speech is revisable even with punctuation at the end of the pass',()=>{
  const s=new SentenceStream(true);
  assert.deepEqual(s.update('I need a train.').segments,[]);
  assert.deepEqual(s.update('I need a train to Jaipur on 7 March 2028. Is there a direct service?').segments,
    ['I need a train to Jaipur on 7 March 2028.']);
  assert.deepEqual(s.update('I need a train to Jaipur on 7 March 2028. Is there a direct service?',true).segments,['Is there a direct service?']);
  assert.equal(pauseCompletes('I need a train.'),false);
  assert.equal(pauseCompletes('The complete price includes the.'),false);
  assert.equal(pauseCompletes('When we arrive at the new hotel.'),false);
  assert.equal(pauseCompletes('Would you prefer a later ride?'),true);
});

test('responses, questions, dates, dependent clauses and embedded questions keep their meaning',()=>{
  const cases=[
    ['Yes, I am bringing my sister.','Do you have tickets?'],
    ['The fare is 8.50 rupees.','How can I pay?'],
    ['Good morning!','Please call me at 4 p.m.','Is that possible?'],
    ['Okay perfect','and do you want to keep the same number?'],
    ['Please let me know when the bus gets here.'],
    ['I have to ask you whether the card I used is still valid.'],
    ['Could you tell me where I should go to get a new card?'],
    ['Do you know if my train is delayed?','I need to get to the airport.'],
    ['If you come to my office I will explain it.']
  ];
  for(const a of cases)assert.deepEqual(new SentenceStream(true).update(a.join(' '),true).segments,a);
});
test('typing, preview updates and a revised initial acknowledgment commit once',()=>{
  const s=new SentenceStream(true);
  assert.equal(s.preview('Perfect'),'Perfect');
  assert.equal(s.commit(),'Perfect');
  assert.equal(s.commit(),'');
  assert.deepEqual(s.update('Okay perfect and where do you work?',true).segments,['and where do you work?']);
  assert.equal(cleanPass(' Thanks. Thanks. ',1,false),'Thanks');
  assert.equal(cleanPass('I need more time. I',7,true),'I need more time.');
  assert.equal(lookup('Okay, all right.','en','hi'),'ठीक है।');
});
test('processing a possible pause does not duplicate audio when speech resumes',()=>{
  const frames=[];
  const s=new Segmenter(assert.fail,f=>frames.push(f),()=>true);
  for(let i=0;i<170;i++)s.push(new Float32Array(320).fill(i<50||i>=70&&i<130?.1:0),i*.02);
  assert.ok(frames.find(f=>f.checkpoint));
  assert.equal(frames.filter(f=>f.finish).length,1);
  assert.equal(frames.reduce((sum,f)=>sum+f.samples.length,0),136*320);
});
test('stop drains the last words, keeps warning flags, and ignores late worker events',async t=>{
  const workers=[],lines=[];
  const prev=globalThis.Worker;
  t.after(()=>{if(prev)globalThis.Worker=prev;else delete globalThis.Worker});
  globalThis.Worker=class{
    constructor(url){this.url=url;workers.push(this)}
    postMessage(m){if(m.code)this.onmessage({data:{kind:'ready'}})}
    terminate(){}
  };
  const p=new PairEngine({enhanced:true,notice(){},fail:assert.fail,draft(){},complete(){},line:(item,best)=>lines.push([best.text,best.uncertain])});
  await p.load('en');
  assert.match(workers[0].url.pathname,/english\/worker.js/);
  const audio={source:'mic',start:0,samples:new Float32Array(24000),finish:true,reason:'stop'};
  p.feed(audio,'en');
  let done=false;p.finish(()=>{done=true});
  assert.equal(done,false);
  const result={data:{key:1,kind:'final',text:'I need directions.',enhanced:true,uncertain:true}};
  workers[0].onmessage(result);
  assert.equal(done,true);
  p.stop();workers[0].onmessage(result);
  assert.deepEqual(lines,[['I need directions.',true]]);
});
test('real packaged model decodes the local station speech sample',async t=>{
  t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(url)));
  const model=await loadEnglish(()=>{});
  const b=await readFile(new URL('../dist/station.pcm',import.meta.url));
  const r=await model(new Float32Array(b.buffer,b.byteOffset,b.length/4));
  assert.match(r.text,/station/i);
});
