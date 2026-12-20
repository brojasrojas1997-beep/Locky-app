const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
function setup(protocol = "http:") {
  const elements = new Map(), timers = new Map(), recs = [], utterances = [];
  let next = 1;
  const element = id => {
    if (!elements.has(id)) elements.set(id, {
      textContent:"", value:"", hidden:true, className:"", handlers:{}, attrs:{},
      setAttribute(k,v) { this.attrs[k]=v; },
      addEventListener(k,v) { this.handlers[k]=v; }
    });
    return elements.get(id);
  };
  class Recognition {
    constructor() { recs.push(this); }
    start() { this.started=true; }
    abort() { this.aborted=true; if (this.onend) this.onend(); }
  }
  class Utterance { constructor(text) { this.text=text; } }
  const synth = {getVoices:()=>[], cancel(){}, speak(u){utterances.push(u);}};
  const window = {SpeechRecognition:Recognition, speechSynthesis:synth, SpeechSynthesisUtterance:Utterance, addEventListener(){}};
  const context = {window, document:{getElementById:element}, location:{protocol}, SpeechSynthesisUtterance:Utterance,
    setTimeout(fn) { const id=next++;timers.set(id,fn);return id; },
    clearTimeout(id) {timers.delete(id);}
  };
  vm.runInNewContext(fs.readFileSync(__dirname+"/app.js","utf8"),context);
  function runTimer() { const item=timers.entries().next().value; assert.ok(item); timers.delete(item[0]);item[1](); }
  return {element,recs,utterances,runTimer};
}
test("inicia la escucha desde el clic y vuelve a escuchar tras hablar", () => {
  const s=setup();
  s.element("toggle").handlers.click();
  assert.equal(s.recs[0].started,true);
  s.recs[0].onstart();
  assert.match(s.utterances[0].text,/Hola, soy Locky/);
  s.utterances[0].onend();
  s.runTimer();
  assert.equal(s.recs[1].started,true);
  s.recs[1].onstart();
  s.recs[1].onresult({resultIndex:0,results:[{isFinal:true,0:{transcript:"Estoy triste"}}]});
  assert.match(s.utterances[1].text,/qué ha pasado/);
});
test("explica cuando el permiso es rechazado", () => {
  const s=setup("file:");
  s.element("toggle").handlers.click();
  s.recs[0].onerror({error:"not-allowed"});
  assert.match(s.element("status").textContent,/permiso/);
  assert.equal(s.element("local-help").hidden,false);
});
