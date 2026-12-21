const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
function setup() {
  const elements=new Map(), spoken=[];
  function element(id) {
    if (!elements.has(id)) elements.set(id,{textContent:"",hidden:true,disabled:false,className:"",value:"",dataset:{},handlers:{},
      addEventListener(type,handler){this.handlers[type]=handler;},setAttribute(){}});
    return elements.get(id);
  }
  let voice, ai, speaker, remote;
  class Voice {
    constructor(options){this.options=options;this.ready=true;voice=this;}
    async start(){this.running=true;return true;}
    stop(){this.running=false;} cancelLoad(){} prepare(){this.options.onReady();}
  }
  class AI {
    constructor(options){this.options=options;this.ready=true;ai=this;}
    generate(messages,delta,done,error){this.request={messages,delta,done,error};}
    cancel(){} dispose(){} prepare(){this.options.onReady();}
  }
  class Speaker {
    constructor(options){this.options=options;this.ready=true;speaker=this;}
    begin(){this.text="";} append(text){this.text+=text;spoken.push(text);}
    finish(){this.options.onStart();this.options.onIdle();}
    cancel(){} dispose(){} prepare(){this.options.onReady();}
  }
  class Realtime {
    constructor(options){this.options=options;remote=this;}
    stop(){} interrupt(){} async start(){return true;}
  }
  const window={location:{hostname:"example.com"},speechSynthesis:{cancel(){}},addEventListener(){}};
  const {LockyConversation,lockyRelevant}=require("./conversation.js");
  vm.runInNewContext(fs.readFileSync(__dirname+"/app.js","utf8"),{
    window,document:{getElementById:element},LockyVoice:Voice,LockyLocalAI:AI,
    LockyLocalSpeaker:Speaker,LockyRealtime:Realtime,LockyConversation,lockyRelevant,
    setTimeout:()=>1,clearTimeout(){},Date
  });
  return {element,spoken,get voice(){return voice;},get ai(){return ai;},get speaker(){return speaker;},get remote(){return remote;}};
}
test("la conversación usa contexto y muestra la respuesta",async()=>{
  const s=setup();
  s.element("toggle").handlers.click();
  await s.element("voice-action").handlers.click();
  assert.match(s.spoken[0],/Cómo te sientes/);
  s.voice.options.onText("Estoy triste");
  assert.match(s.element("heard").textContent,/Estoy triste/);
  assert.match(s.element("caption").textContent,/pesando|difícil|momento/);
  s.voice.options.onText("Estoy pintando una acuarela");
  assert.equal(s.ai.request.messages.at(-1).content,"Estoy pintando una acuarela");
  s.ai.request.delta("Una acuarela suena bonita. ");
  s.ai.request.delta("¿Qué estás pintando?");
  s.ai.request.done();
  assert.equal(s.element("caption").textContent,"Una acuarela suena bonita. ¿Qué estás pintando?");
  s.voice.options.onText("La acuarela lleva azul");
  assert.equal(s.ai.request.messages.at(-2).role,"assistant");
  assert.equal(s.ai.request.messages.at(-1).content,"La acuarela lleva azul");
});
test("una señal de crisis usa la respuesta de apoyo",async()=>{
  const s=setup();
  s.element("toggle").handlers.click(); await s.element("voice-action").handlers.click();
  s.voice.options.onText("Quiero matarme");
  assert.equal(s.ai.request,undefined);
  assert.match(s.spoken.at(-1),/emergencias/);
});
test("la muestra genera y reproduce una respuesta sin activar el micrófono",()=>{
  const s=setup();
  s.element("toggle").handlers.click();
  s.element("voice-preview").handlers.click();
  assert.equal(s.voice.running,undefined);
  assert.equal(s.ai.request,undefined);
  assert.match(s.element("caption").textContent,/¿Qué fue|¿Qué es|¿Por dónde/);
  assert.match(s.element("status").textContent,/Muestra terminada/);
  assert.equal(s.element("voice-action").disabled,false);
});
test("la voz en línea requiere una elección explícita",()=>{
  const s=setup();
  s.element("toggle").handlers.click();
  s.element("realtime-action").handlers.click();
  assert.equal(s.element("cloud-consent").hidden,false);
  assert.equal(s.element("voice-panel").hidden,true);
  s.element("cloud-back").handlers.click();
  assert.equal(s.element("voice-panel").hidden,false);
});
