import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {clues,detectText,direction,formatTranscript,stamp,hindiNeedsScriptReview} from '../dist/detect.js';
import {Segmenter} from '../dist/segment.js';
import {Capture} from '../dist/capture.js';
import {interpret,preparePair} from '../dist/engine.js';

test('common speech and text clues are multilingual',async()=>{
  for(const [text,code] of [
    ['Bonjour, comment allez-vous ?', 'fr'],['मैं ठीक हूँ।','hi'],['Aap kaise ho?', 'hi'],
    ['¿Dónde está la estación de tren más cercana?', 'es'],['これは日本語です。','ja'],['你好世界！','zh'],
    ['बिहानको बस कहिले आउँछ होला?','ne'],['ขอบคุณ!', 'th'],['आपका नाम क्या है?', 'hi'],
    ['أين المحطة؟','ar'],['저는 학생입니다.','ko'],['Dov’è la stazione?', 'it'],['Good morning!', 'en']
  ])assert.equal(await detectText(text),code,text);
  assert.equal(clues('..').code,'');
});
test('Hindi caption review accepts code-switching and Roman Hindi',()=>{
  for(const text of ['भाई, push complete है ना?','Meeting kal hai','push complete','तू सही है भाई','2026']){
    assert.equal(hindiNeedsScriptReview(text),false,text);
  }
  assert.equal(hindiNeedsScriptReview('(弦)'),true);
});
test('auto-detected speech routes to the preferred language and back to the latest partner',()=>{
  const first=direction('fr','hi','en',true);
  assert.deepEqual(first,{from:'fr',to:'hi',partner:'fr'});
  assert.equal(direction('hi','hi',first.partner,true).to,'fr');
  assert.equal(direction('hi','hi','fr',false).to,'hi');
  assert.equal(direction('xx','hi','en',true),null);
});
test('two prerecorded phrases separated by silence form two segments of 16 kHz PCM',()=>{
  const a=readFileSync(new URL('../dist/sample.pcm',import.meta.url));
  const sample=new Float32Array(a.buffer,a.byteOffset,a.length/4);
  const rows=[],segment=new Segmenter(r=>rows.push(r));
  let time=0;
  function feed(frame){time+=.02;segment.push(frame,time)}
  for(let j=0;j<2;j++){
    for(let i=0;i+320<=sample.length;i+=320)feed(sample.slice(i,i+320));
    for(let i=0;i<80;i++)feed(new Float32Array(320));
  }
  assert.equal(rows.length,2);
  assert.ok(rows[0].samples.length>16000*2);
  assert.ok(rows[0].end<rows[1].start);
});
test('brief clicks stay below the minimum and long speech is bounded',()=>{
  const rows=[],v=new Segmenter(x=>rows.push(x));
  const sound=new Float32Array(320).fill(.03),silence=new Float32Array(320);
  for(let i=0;i<80;i++)v.push(i<5?sound:silence,i*.02);
  assert.equal(rows.length,0);
  for(let i=0;i<930;i++)v.push(sound,2+i*.02);
  assert.equal(rows.length,4);assert.ok(rows.every(x=>x.samples.length<=210*320));
});
test('missing audio and permission races release the shared tracks',()=>{
  let stopped=0;
  const track={stop:()=>stopped++,addEventListener:()=>{}};
  const capture=new Capture({});
  assert.throws(()=>capture.track({getTracks:()=>[track],getAudioTracks:()=>[]},'screen'),/wasn’t shared/);
  capture.stop();
  assert.throws(()=>capture.track({getTracks:()=>[track],getAudioTracks:()=>[track]},'mic'),/Stopped/);
  assert.equal(stopped,2);
});
test('push-to-talk mutes between turns and flushes the held segment on release',()=>{
  const track={enabled:true,addEventListener:()=>{}};
  const capture=new Capture({clock:()=>2,pushToTalk:true});
  capture.track({getAudioTracks:()=>[track],getTracks:()=>[track]},'mic');
  assert.equal(track.enabled,false);
  const rows=[],segment=new Segmenter(row=>rows.push(row));
  capture.nodes.push({source:'mic',segment});
  capture.hold(true);
  assert.equal(track.enabled,true);
  for(let i=1;i<=20;i++)segment.push(new Float32Array(320).fill(.03),i*.02);
  capture.hold(false);
  assert.equal(track.enabled,false);
  assert.equal(rows.length,1);
  capture.pause(true);
  capture.hold(true);
  assert.equal(track.enabled,false);
  capture.pause(false);
  assert.equal(track.enabled,false);
  capture.hold(true);
  assert.equal(track.enabled,true);
});
test('transcript export preserves both scripts, subtitle timing and failed captions',()=>{
  const rows=[{from:'en',to:'hi',start:1.2,end:4.1,text:'Hello!',answer:'नमस्ते!'},{from:'hi',to:'en',start:5,end:7,text:'धन्यवाद!',answer:''}];
  assert.equal(stamp(3661.2,true),'01:01:01,200');
  const out=formatTranscript(rows,'srt');
  assert.ok(out.includes('1\n00:00:01,200 --> 00:00:04,500\nनमस्ते!'));
  assert.ok(out.endsWith('धन्यवाद!'));
  assert.ok(formatTranscript(rows).includes('English · Hello!\nHindi · नमस्ते!'));
});
test('both prepared browser models are reused with online translation off',async()=>{
  let loads=0;
  globalThis.Translator={create:async({sourceLanguage})=>{loads++;return {translate:async()=>sourceLanguage,destroy(){}}}};
  const signal=new AbortController().signal, report=()=>{};
  try{
    await preparePair('fr','hi',signal,report);
    await preparePair('hi','fr',signal,report);
    for(const [from,to] of [['fr','hi'],['hi','fr'],['fr','hi']]){
      const r=await interpret({text:'non-phrasebook test',from,to,allowOnline:false,signal,report});
      assert.equal(r.answer,from);
    }
    assert.equal(loads,2);
  }finally{delete globalThis.Translator}
});
