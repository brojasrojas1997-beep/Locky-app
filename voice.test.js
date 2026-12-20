const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
function setup() {
  const elements = new Map(), timers = new Map(), recs = [], utterances = [];
  let next = 1, now = 100000;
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
  const context = {window, document:{getElementById:element}, location:{protocol:"https:"},
    SpeechSynthesisUtterance:Utterance, Date:{now:()=>now},
    setTimeout(fn) { const id=next++;timers.set(id,fn);return id; },
    clearTimeout(id) {timers.delete(id);}
  };
  vm.runInNewContext(fs.readFileSync(__dirname+"/app.js","utf8"),context);
  function runTimer() {const item=timers.entries().next().value;assert.ok(item);timers.delete(item[0]);item[1]();}
  function result(rec, text) {rec.onresult({resultIndex:0,results:[{isFinal:true,0:{transcript:text}}]});}
  return {element,recs,utterances,runTimer,result,advance:ms=>{now+=ms;}};
}
test("mantiene la escucha durante el saludo y varias respuestas", () => {
  const s=setup(); s.element("toggle").handlers.click();
  const rec=s.recs[0]; assert.equal(rec.started,true); assert.equal(rec.continuous,true);
  rec.onstart(); assert.match(s.utterances[0].text,/Hola, soy Locky/);
  assert.notEqual(rec.aborted,true);
  s.result(rec,"Hola, soy Locky"); assert.equal(s.utterances.length,1);
  s.utterances[0].onend(); s.advance(1000);
  s.result(rec,"Estoy triste"); assert.match(s.utterances[1].text,/qué ha pasado/);
  s.utterances[1].onend(); s.advance(1000);
  s.result(rec,"Hoy fue un día difícil"); assert.equal(s.utterances.length,3);
  assert.equal(s.recs.length,1); assert.equal(s.element("toggle").attrs["aria-pressed"],"true");
});
test("reconecta sin repetir el saludo si el navegador termina la escucha", () => {
  const s=setup();s.element("toggle").handlers.click();s.recs[0].onstart();
  s.utterances[0].onend();s.advance(3000);s.recs[0].onend();s.runTimer();
  s.recs[1].onstart();assert.equal(s.utterances.length,1);
  assert.equal(s.element("toggle").attrs["aria-pressed"],"true");
});
test("permiso rechazado permite reintentar sin reiniciar la conversación", () => {
  const s=setup();s.element("toggle").handlers.click();s.recs[0].onstart();
  s.utterances[0].onend();s.recs[0].onerror({error:"not-allowed"});
  assert.match(s.element("status").textContent,/bloqueó/);
  assert.match(s.element("toggle-label").textContent,/Reintentar/);
  s.element("toggle").handlers.click();s.recs[1].onstart();
  assert.equal(s.utterances.length,1);
  s.element("toggle").handlers.click();
  assert.equal(s.element("toggle").attrs["aria-pressed"],"false");
});
