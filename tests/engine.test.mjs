import {test} from 'node:test';
import assert from 'node:assert/strict';
import {languages as L,lookup} from '../dist/phrases.js';
import {phrasebook,segments,interpret} from '../dist/engine.js';

test('32 languages, all 24 phrases in all 992 directions',()=>{
  const codes=Object.keys(L);
  assert.equal(codes.length,32);
  for(const from of codes){
    assert.equal(L[from].phrases.length,24);
    for(const to of codes)if(from!==to){
      L[from].phrases.forEach((s,n)=>assert.equal(lookup(s,from,to),L[to].phrases[n],from+' to '+to+' phrase '+n));
    }
  }
});
test('Roman Hindi, punctuation, and multiple sentences',()=>{
  assert.equal(lookup('Aap kaise ho?','hi','en'),'How are you?');
  assert.equal(lookup('आप कैसे हैं','hi','en'),'How are you?');
  assert.equal(lookup('HELLO, HOW ARE YOU?','en','hi'),'नमस्ते, आप कैसे हैं?');
  assert.equal(phrasebook('Thank you. Good night!','en','es'),'¡Gracias! ¡Buenas noches!');
  assert.equal(phrasebook('A completely new phrase.','en','es'),'');
});
test('long non-ASCII input never exceeds the UTF-8 limit',()=>{
  for(const unit of ['नमस्ते। ','Hello, this is a long sentence! ','😀','こんにちは。','อรุณสวัสดิ์ ','abc','🌱 café. ']){
    const s=unit.repeat(300);
    const parts=segments(s);
    for(const p of parts){
      assert.ok(Buffer.byteLength(p)<=480);assert.ok(p.isWellFormed());assert.ok(p.length);
    }
    assert.equal(parts.join('').replace(/\s/g,''),s.replace(/\s/g,''));
  }
});
function request(options={}){
  return interpret({text:'An unfamiliar input & a question?',from:'en',to:'es',signal:new AbortController().signal,report:()=>{},...options})
}
test('requests are encoded, output is decoded and quota failures handled',async t=>{
  let url;
  t.mock.method(globalThis,'fetch',async u=>{
    url=new URL(u);
    return Response.json({responseStatus:200,responseData:{translatedText:'Uno &amp; dos'}});
  });
  assert.equal((await request()).answer,'Uno & dos');
  assert.equal(url.searchParams.get('langpair'),'en|es');
  assert.equal(url.searchParams.get('q'),'An unfamiliar input & a question?');
  globalThis.fetch=async()=>Response.json({responseStatus:429});
  await assert.rejects(request(),/limit/);
  globalThis.fetch=async()=>Response.json({responseStatus:400});
  await assert.rejects(request(),/couldn’t translate/);
  globalThis.fetch=async()=>{throw Error('offline')};
  await assert.rejects(request(),/reach MyMemory/);
});
test('device-only, cancellation and installed browser models',async t=>{
  const spy=t.mock.method(globalThis,'fetch',()=>{throw Error('network must not be used')});
  await assert.rejects(request({allowOnline:false}),/device/);
  const c=new AbortController();c.abort();
  await assert.rejects(request({signal:c.signal}),{name:'AbortError'});
  globalThis.Translator={availability:async()=>'available',create:async()=>({translate:async()=>'Una pregunta'})};
  try{
    assert.equal((await request()).answer,'Una pregunta');
    assert.equal(spy.mock.calls.length,0);
  }finally{delete globalThis.Translator}
});

test('prefer the complete sentence over a higher ranked partial translation memory hit',async t=>{
  const text='i am going to delhi tomorrow morning';
  const matches=[
    {segment:'I am going to Delhi tomorrow',translation:'मैं कल ग्लासगो जाऊंगा',match:.89},
    {segment:text,translation:'मैं कल सुबह दिल्ली जा रहा हूँ',model:'neural',match:.85}
  ];
  t.mock.method(globalThis,'fetch',async()=>Response.json({
    responseStatus:200,responseData:{translatedText:matches[0].translation,match:.89},matches
  }));
  assert.equal((await request({text,to:'hi'})).answer,'मैं कल सुबह दिल्ली जा रहा हूँ');
  matches.pop();
  await assert.rejects(request({text,to:'hi'}),/similar sentence/);
});

test('use the Indian English and Hindi locale pair for online English to Hindi',async t=>{
  let pair;
  t.mock.method(globalThis,'fetch',async url=>{
    pair=new URL(url).searchParams.get('langpair');
    return Response.json({responseStatus:200,responseData:{translatedText:'तुम मेरी कब मदद कर सकते हो'}});
  });
  await request({text:'when can you help me',to:'hi'});
  assert.equal(pair,'en-IN|hi-IN');
});
