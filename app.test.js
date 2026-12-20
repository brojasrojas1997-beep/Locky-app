const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

test("una frase reconocida recibe respuesta y se muestra al usuario", async () => {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      textContent: "", hidden: true, disabled: false, className: "", value: "",
      handlers: {},
      addEventListener(type, handler) { this.handlers[type] = handler; },
      setAttribute() {}
    });
    return elements.get(id);
  }
  let voice;
  const spoken = [];
  class FakeVoice {
    constructor(options) { this.options = options; this.ready = true; voice = this; }
    async start() { this.running = true; return true; }
    stop() { this.running = false; }
    cancelLoad() {}
  }
  class Utterance { constructor(text) { this.text = text; } }
  const speechSynthesis = { cancel() {}, getVoices: () => [], speak: u => spoken.push(u) };
  const window = { speechSynthesis, SpeechSynthesisUtterance: Utterance, addEventListener() {} };
  vm.runInNewContext(fs.readFileSync(__dirname + "/app.js", "utf8"), {
    window, document: {getElementById: element}, LockyVoice: FakeVoice,
    SpeechSynthesisUtterance: Utterance, setTimeout: () => 1, clearTimeout() {}, Date
  });
  element("toggle").handlers.click();
  await element("voice-action").handlers.click();
  assert.match(spoken[0].text, /Cómo te sientes/);
  spoken[0].onend();
  voice.options.onText("Estoy triste y con ansiedad");
  assert.match(element("heard").textContent, /Estoy triste/);
  assert.equal(element("heard").hidden, false);
  assert.match(spoken[1].text, /respirar/);
  assert.equal(element("caption").textContent, spoken[1].text);
});
