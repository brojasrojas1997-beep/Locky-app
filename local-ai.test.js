const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
function setup() {
  const workers=[], played=[], fallback=[], states=[];
  class Worker {
    constructor(){workers.push(this);}
    postMessage(m){
      if(m.type==="load") queueMicrotask(()=>this.onmessage({data:{type:"ready"}}));
      if(m.type==="speak") queueMicrotask(()=>this.onmessage({data:{type:"audio",id:m.id,audio:m.text}}));
    }
    terminate(){}
  }
  class Audio {
    constructor(url){this.url=url;}
    play(){played.push(this.url);queueMicrotask(()=>this.onended?.());return Promise.resolve();}
    pause(){}
  }
  const window={LOCKY_LANGUAGE_WORKER:"language",LOCKY_SPEECH_WORKER:"speech"};
  const URL={createObjectURL:x=>x,revokeObjectURL(){}};
  class Blob {constructor(parts){this.parts=parts;}}
  vm.runInNewContext(fs.readFileSync(__dirname+"/local-ai.js","utf8"),
    {window,Worker,Audio,URL,Blob,setTimeout,clearTimeout,Promise,queueMicrotask});
  return {window,workers,played,fallback,states};
}
test("reproduce frases en orden y termina al cerrar la respuesta",async()=>{
  const s=setup(); let ready, idle;
  const readyPromise=new Promise(r=>ready=r), idlePromise=new Promise(r=>idle=r);
  const speaker=new s.window.LockyLocalSpeaker({onStatus(){},onReady:ready,onError(){},
    onStart:()=>s.states.push("speaking"),onIdle:idle,browserSpeak:async t=>s.fallback.push(t)});
  speaker.prepare(); await readyPromise;
  speaker.begin();speaker.append("Hola. ¿Cómo ");speaker.append("estás? ");speaker.finish();
  await idlePromise;
  assert.equal(s.played.length,2);
  assert.equal(s.fallback.length,0);
  assert.equal(s.states.length,2);
  speaker.dispose();
});
test("las respuestas locales descartan eventos cancelados",async()=>{
  const s=setup(); let ready;
  const p=new Promise(r=>ready=r);
  const ai=new s.window.LockyLocalAI({onStatus(){},onReady:ready,onError(){}});
  ai.prepare();await p;
  let received="";
  ai.generate([{role:"user",content:"Hola"}],x=>received+=x,()=>{},()=>{});
  const id=ai.job.id;ai.cancel();
  s.workers[0].onmessage({data:{type:"delta",id,text:"No debe sonar"}});
  assert.equal(received,"");
  ai.dispose();
});
test("la voz continua sintetiza una respuesta breve en una sola pieza",async()=>{
  const s=setup();let ready,idle;
  const p=new Promise(r=>ready=r),done=new Promise(r=>idle=r);
  const speaker=new s.window.LockyLocalSpeaker({onStatus(){},onReady:ready,onError(){},
    onStart(){},onIdle:idle,browserSpeak:async()=>{}});
  speaker.prepare();await p;
  speaker.begin({continuous:true});speaker.append("Te escucho. ");speaker.append("¿Qué pasó?");speaker.finish();
  await done;assert.equal(s.played.length,1);speaker.dispose();
});
