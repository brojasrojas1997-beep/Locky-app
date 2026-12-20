const el = id => document.getElementById(id);
const synth = window.speechSynthesis;
const normalize = text => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
let active = false, speaking = false, panelOpen = false, topic = "mood", turn = 0;
let watchdog = null, breathTimer = null, micCheck = null, ignoreUntil = 0;
function display(label, mode = "") {
  el("status").textContent = label;
  el("stage").className = "stage" + (mode ? " " + mode : "");
}
const voice = new LockyVoice({
  isBusy: () => speaking || Date.now() < ignoreUntil,
  onStatus: text => display(text, active && !speaking ? "listening" : ""),
  onText: text => {
    if (!active || speaking) return;
    el("heard").textContent = "Te oí decir: " + text;
    el("heard").hidden = false;
    try { respond(text); }
    catch {
      display("Recibí tu voz, pero no pude preparar la respuesta.");
      el("fallback").hidden = false;
    }
  },
  onLevel: ({level, state}) => {
    if (!active) return;
    clearTimeout(micCheck);
    el("mic-level").value = level;
    const labels = {
      quiet:"Micrófono activo · sin señal de voz",
      sound:"Señal de audio detectada",
      speech:"Voz detectada · sigue hablando",
      processing:"Transcribiendo tu frase",
      paused:"Escucha en pausa mientras Locky habla"
    };
    if (el("mic-state").textContent !== labels[state]) el("mic-state").textContent = labels[state];
    el("send-phrase").disabled = speaking || voice.processing || state === "paused";
  },
  onReady: () => {
    el("voice-action").disabled = false;
    el("voice-action").textContent = "Activar micrófono";
    display("Voz preparada.");
  },
  onError: message => {
    active = false; speaking = false; turn++; clearTimeout(watchdog); clearTimeout(micCheck);
    if (synth) synth.cancel();
    el("voice-panel").hidden = false; panelOpen = true;
    el("voice-meter").hidden = true;
    el("voice-action").disabled = false;
    el("voice-action").textContent = voice.ready ? "Activar micrófono" : "Descargar y preparar voz";
    el("toggle-label").textContent = "Cerrar preparación";
    el("toggle").setAttribute("aria-pressed","false");
    el("fallback").hidden = false; el("end-chat").hidden = false;
    display(message);
  }
});
function stop() {
  active = false; speaking = false; panelOpen = false; turn++;
  clearTimeout(watchdog); clearTimeout(breathTimer); clearTimeout(micCheck);
  voice.stop(); voice.cancelLoad();
  if (synth) synth.cancel();
  el("toggle").setAttribute("aria-pressed","false");
  el("toggle-label").textContent = "Hablar con Locky";
  el("voice-panel").hidden = true; el("end-chat").hidden = true; el("fallback").hidden = true;
  el("voice-meter").hidden = true; el("heard").hidden = true;
  el("send-phrase").hidden = true;
  el("caption").className = "sr"; el("replay").hidden = true;
  display("Toca para conversar");
}
function speak(text) {
  const id = ++turn;
  el("caption").textContent = text;
  el("caption").className = "caption-visible";
  clearTimeout(watchdog);
  if (!active || !synth || !window.SpeechSynthesisUtterance) {
    speaking = false; el("caption").className = "caption-visible"; el("replay").hidden = false;
    display("Voz de salida no disponible."); return;
  }
  speaking = true; synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "es-ES"; u.rate = .92;
  const voices = synth.getVoices();
  const v = voices.find(x=>/^es/i.test(x.lang) && x.localService) || voices.find(x=>/^es/i.test(x.lang));
  if (v) u.voice=v;
  display("Locky está hablando", "speaking");
  const finish = (failed=false) => {
    if (id !== turn || !speaking) return;
    clearTimeout(watchdog); speaking=false; ignoreUntil=Date.now()+850;
    el("caption").className = "caption-visible";
    el("replay").hidden = false;
    display(failed ? "No se pudo reproducir la voz." : voice.running ? "Micrófono activo · mira el medidor." : "Respuesta preparada.");
  };
  u.onstart = () => { if (id===turn) {clearTimeout(watchdog);watchdog=setTimeout(()=>finish(true),Math.max(15000,text.length*160));} };
  u.onend = () => finish();
  u.onerror = () => finish(true);
  watchdog=setTimeout(()=>{if(id===turn){synth.cancel();finish(true);}},3500);
  synth.speak(u);
}
function respond(raw) {
  const t = normalize(raw.trim());
  if (!t) return;
  if (/^(para|pausa|detente|silencio|adios|parar)$/.test(t)) { stop(); return; }
  if (/^(repite|repetir|otra vez)$/.test(t)) { speak(el("caption").textContent); return; }
  if (/suicid|matarme|hacerme dano|quitarme la vida|no quiero vivir|autolesion/.test(t)) {
    topic = "support";
    speak("Siento que estés pasando por esto. Si estás en peligro inmediato, llama a emergencias de tu país o acude a urgencias. Si puedes, contacta ahora a alguien de confianza. ¿Puedes estar con alguien?"); return;
  }
  if (/ayuda|apoyo|terapeuta|profesional/.test(t)) {
    topic = "support";
    speak("Puedes hablar con alguien de confianza o con un profesional de salud mental. Si estás en peligro inmediato, llama a emergencias de tu país. ¿Quieres contarme qué apoyo necesitas?"); return;
  }
  if (topic === "offer" && /\b(si|vale|claro|quiero|ok)\b/.test(t)) {
    topic = "breath";
    const steps = ["Inhala suavemente.", "Exhala despacio.", "Inhala suavemente.", "Exhala despacio. Terminamos. ¿Cómo te sientes ahora?"];
    let n = 0;
    const step = () => {
      if (!active || topic !== "breath") return;
      speak(steps[n++]);
      if (n < steps.length) breathTimer = setTimeout(step, 5500);
      else { topic = "detail"; }
    };
    step(); return;
  }
  if (/respirar|respiracion|ansiedad|ansioso|panico|nervios/.test(t)) {
    topic = "offer"; speak("Podemos respirar suavemente juntos. ¿Quieres probar?"); return;
  }
  if (/triste|llor|deprim|vacio|solo|sola/.test(t)) {
    topic = "detail"; speak("Gracias por decirme cómo te sientes. Debe ser difícil. ¿Quieres contarme qué ha pasado hoy?"); return;
  }
  if (/cansad|agotad|dormir|insomnio/.test(t)) {
    topic = "detail"; speak("Suena a que necesitas descansar. ¿Qué crees que te está quitando energía?"); return;
  }
  if (/feliz|alegre|bien|tranquilo|tranquila/.test(t)) {
    topic = "detail"; speak("Me alegra saberlo. ¿Qué te ha ayudado a sentirte así?"); return;
  }
  if (topic === "mood") {
    topic = "detail"; speak("Gracias por contármelo. ¿Qué crees que ha influido en cómo te sientes hoy?"); return;
  }
  if (topic === "detail") {
    topic = "next"; speak("Te escucho. ¿Prefieres seguir hablando, hacer una pausa o buscar apoyo?"); return;
  }
  topic = "detail"; speak("Gracias por compartirlo. ¿Qué necesitas en este momento?");
}



el("toggle").addEventListener("click", () => {
  if (active || panelOpen) { stop(); return; }
  panelOpen = true;
  el("voice-panel").hidden = false; el("end-chat").hidden = false;
  el("voice-action").disabled = false;
  el("voice-action").textContent = voice.ready ? "Activar micrófono" : "Descargar y preparar voz";
  el("toggle-label").textContent = "Cerrar preparación";
  display("Prepara la voz para conversar.");
});
el("voice-action").addEventListener("click", async () => {
  if (!voice.ready) { el("voice-action").disabled = true; voice.prepare(); return; }
  el("voice-action").disabled = true;
  const ok = await voice.start();
  if (!ok) { el("voice-action").disabled = false; return; }
  active=true; panelOpen=false; topic="mood";
  el("voice-panel").hidden=true; el("end-chat").hidden=true; el("fallback").hidden=true;
  el("voice-meter").hidden=false; el("send-phrase").hidden=false;
  el("mic-state").textContent="Micrófono activo · esperando tu voz";
  el("toggle-label").textContent="Detener conversación";
  el("toggle").setAttribute("aria-pressed","true");
  micCheck=setTimeout(()=>{
    if (active && !voice.lastFrame) {
      el("mic-state").textContent="No llega audio. Revisa el micrófono o abre Locky en otro navegador.";
      if (!speaking) display("No llega audio del micrófono.");
    }
  },6000);
  speak("Hola, soy Locky. ¿Cómo te sientes hoy?");
});
el("end-chat").addEventListener("click", stop);
el("send-phrase").addEventListener("click", () => {
  if (!active || speaking || voice.processing) return;
  if (!voice.flush()) display("No recibí suficiente sonido. Acércate al micrófono e intenta de nuevo.");
});
el("replay").addEventListener("click", () => { if(active) speak(el("caption").textContent); });
el("text-form").addEventListener("submit", event => {
  event.preventDefault();
  const value=el("text-input").value.trim(); if(!value) return;
  el("text-input").value="";
  if (!active) {active=true;topic="mood";}
  respond(value);
});
window.addEventListener("pagehide", stop);

