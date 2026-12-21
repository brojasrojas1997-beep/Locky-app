const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
function setup() {
  const window={}; const sent=[], statuses=[], texts=[];
  vm.runInNewContext(fs.readFileSync(__dirname+"/voice-local.js","utf8"),{window,Float32Array});
  let busy=false;
  const voice=new window.LockyVoice({onStatus:s=>statuses.push(s),onText:s=>texts.push(s),
    onReady(){},onError:e=>{throw Error(e);},isBusy:()=>busy});
  voice.running=true;voice.noise=.003;voice.epoch=4;
  voice.worker={postMessage:m=>sent.push(m)};
  return {voice,sent,statuses,texts,busy:v=>{busy=v;}};
}
test("segmenta voz y envía audio mono a 16 kHz",()=>{
  const s=setup(), speech=new Float32Array(4096).fill(.04), silence=new Float32Array(4096);
  for(let i=0;i<8;i++)s.voice.audio(speech,48000);
  for(let i=0;i<16;i++)s.voice.audio(silence,48000);
  assert.equal(s.sent.length,1);assert.equal(s.sent[0].type,"transcribe");
  assert.equal(s.sent[0].id,4);assert.ok(s.sent[0].audio.length>8000);
  assert.equal(s.voice.processing,true);
});
test("descarta silencio y voz de Locky mientras habla",()=>{
  const s=setup();s.busy(true);
  for(let i=0;i<30;i++)s.voice.audio(new Float32Array(4096).fill(.08),48000);
  s.busy(false);
  for(let i=0;i<30;i++)s.voice.audio(new Float32Array(4096),48000);
  assert.equal(s.sent.length,0);
});
test("una pausa breve no corta la frase",()=>{
  const s=setup(),speech=new Float32Array(4096).fill(.04),silence=new Float32Array(4096);
  for(let i=0;i<5;i++)s.voice.audio(speech,48000);
  for(let i=0;i<5;i++)s.voice.audio(silence,48000);
  assert.equal(s.sent.length,0);
  for(let i=0;i<5;i++)s.voice.audio(speech,48000);
  for(let i=0;i<16;i++)s.voice.audio(silence,48000);
  assert.equal(s.sent.length,1);
});

test("muestra señal y permite enviar una frase corta",()=>{
  const s=setup(), levels=[];
  s.voice.onLevel=level=>levels.push(level);
  for(let i=0;i<4;i++) s.voice.audio(new Float32Array(4096).fill(.025),48000);
  assert.ok(levels.some(x=>x.level>0 && x.state==="speech"));
  assert.equal(s.voice.flush(),true);
  assert.equal(s.sent.length,1);
});

test("no envía silencio con el botón manual",()=>{
  const s=setup();
  for(let i=0;i<5;i++) s.voice.audio(new Float32Array(4096),48000);
  assert.equal(s.voice.flush(),false);
  assert.equal(s.sent.length,0);
});

test("una interrupción conserva el comienzo de la nueva frase",()=>{
  const s=setup(); let interruptions=0;
  s.voice.echoCancellation=true;
  s.voice.canInterrupt=()=>true;
  s.voice.onInterrupt=()=>{interruptions++;s.busy(false);};
  s.busy(true);
  for(let i=0;i<8;i++) s.voice.audio(new Float32Array(4096).fill(.05),48000);
  assert.equal(interruptions,1);
  assert.ok(s.voice.voiced>0);
  assert.ok(s.voice.parts.length>0);
});
