const el = id => document.getElementById(id);
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const synth = window.speechSynthesis;
let active = false, paused = false, speaking = false, listening = false, starting = false;
let recognition = null, retry = null, watchdog = null, startTimer = null, breathTimer = null;
let turn = 0, topic = "mood", greeted = false, shortEnds = 0, ignoreUntil = 0;
const normalize = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function display(label, mode = "") {
  el("status").textContent = label;
  el("stage").className = "stage" + (mode ? " " + mode : "");
}
function clearTimers() {
  clearTimeout(retry); clearTimeout(watchdog); clearTimeout(startTimer);
}
function discardRecognition() {
  const old = recognition; recognition = null; listening = false; starting = false;
  if (old) { try { old.abort(); } catch {} }
}
function stop() {
  active = false; paused = false; speaking = false; turn++;
  clearTimers(); clearTimeout(breathTimer); discardRecognition();
  if (synth) synth.cancel();
  el("toggle").setAttribute("aria-pressed", "false");
  el("toggle-label").textContent = "Hablar con Locky";
  el("end-chat").hidden = true;
  display("Toca para conversar");
}
function pauseListen(message) {
  paused = true; speaking = false; turn++;
  clearTimers(); clearTimeout(breathTimer); discardRecognition();
  if (synth) synth.cancel();
  el("toggle-label").textContent = "Reintentar micrófono";
  el("end-chat").hidden = false;
  el("fallback").hidden = false;
  display(message);
}
function scheduleListen(delay = 500) {
  clearTimeout(retry);
  if (!active || paused || speaking || listening || starting || recognition || topic === "breath") return;
  retry = setTimeout(beginListen, delay);
}
function beginListen() {
  if (!active || paused || speaking || listening || starting || recognition || topic === "breath") return;
  if (!SpeechRecognition) { pauseListen("Este navegador no ofrece reconocimiento de voz. Abre Locky en Chrome o Edge."); return; }
  let rec;
  try { rec = new SpeechRecognition(); } catch { pauseListen("No se pudo iniciar el reconocimiento de voz."); return; }
  recognition = rec; starting = true;
  rec.lang = "es-ES"; rec.continuous = true; rec.interimResults = false;
  let startedAt = 0;
  rec.onstart = () => {
    if (recognition !== rec || !active) return;
    clearTimeout(startTimer); starting = false; listening = true; startedAt = Date.now();
    if (!greeted) {
      greeted = true;
      speak("Hola, soy Locky. ¿Cómo te sientes hoy?");
    } else if (!speaking) display("Te escucho. Puedes hablar ahora.", "listening");
  };
  rec.onresult = event => {
    if (recognition !== rec || !active || paused || speaking || Date.now() < ignoreUntil) return;
    for (let i=event.resultIndex; i<event.results.length; i++) {
      const result = event.results[i];
      if (result && result.isFinal && result[0].transcript.trim()) {
        shortEnds = 0; respond(result[0].transcript); break;
      }
    }
  };
  rec.onerror = event => {
    if (recognition !== rec || !active) return;
    const errors = {
      "not-allowed":"El navegador bloqueó la escucha. Permite el micrófono y pulsa Reintentar.",
      "service-not-allowed":"El servicio de voz no está disponible aquí. Prueba Chrome o Edge.",
      "audio-capture":"No se encontró un micrófono disponible.",
      "network":"El servicio de voz no respondió. Comprueba tu conexión y pulsa Reintentar.",
      "language-not-supported":"El reconocimiento no admite español en este navegador."
    };
    if (errors[event.error]) { pauseListen(errors[event.error]); return; }
    if (event.error === "no-speech" && !speaking) display("Sigo esperando tu voz.", "listening");
  };
  rec.onend = () => {
    if (recognition !== rec) return;
    clearTimeout(startTimer); recognition = null; listening = false; starting = false;
    if (!active || paused) return;
    const duration = startedAt ? Date.now()-startedAt : 0;
    shortEnds = duration < 1800 && !speaking ? shortEnds+1 : 0;
    if (shortEnds >= 3) { pauseListen("La escucha se interrumpió varias veces. Pulsa Reintentar o abre Locky en Chrome o Edge."); return; }
    if (!speaking) { display("Reconectando el micrófono…"); scheduleListen(700); }
  };
  display("Iniciando el micrófono…");
  try {
    rec.start();
    if (starting) startTimer = setTimeout(() => {
      if (recognition === rec && starting) pauseListen("El micrófono no inició. Pulsa Reintentar.");
    }, 12000);
  } catch { pauseListen("No se pudo iniciar la escucha. Pulsa Reintentar."); }
}
function speak(text) {
  const id = ++turn;
  el("caption").textContent = text;
  clearTimeout(retry); clearTimeout(watchdog);
  if (!active || !synth || !window.SpeechSynthesisUtterance) {
    speaking = false; if (listening) display("Te escucho. Puedes hablar ahora.", "listening"); else scheduleListen(); return;
  }
  speaking = true;
  // Keep the recognition session open. Discard its results while Locky speaks.
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "es-ES"; utterance.rate = .92;
  const voices = synth.getVoices();
  const voice = voices.find(v => /^es/i.test(v.lang) && v.localService) || voices.find(v => /^es/i.test(v.lang));
  if (voice) utterance.voice = voice;
  display("Locky está hablando", "speaking");
  const finish = () => {
    if (id !== turn || !speaking) return;
    clearTimeout(watchdog); speaking = false; ignoreUntil = Date.now()+750;
    if (listening) display("Te escucho. Puedes hablar ahora.", "listening");
    else { display("Preparando la escucha…"); scheduleListen(); }
  };
  utterance.onstart = () => {
    if (id !== turn) return;
    clearTimeout(watchdog); watchdog = setTimeout(finish, Math.max(15000, text.length*160));
  };
  utterance.onend = finish; utterance.onerror = finish;
  watchdog = setTimeout(() => { if (id === turn) { synth.cancel(); finish(); } }, 3500);
  synth.speak(utterance);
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
  if (active && !paused) { stop(); return; }
  if (!active) { active = true; greeted = false; topic = "mood"; }
  paused = false; shortEnds = 0;
  el("toggle").setAttribute("aria-pressed", "true");
  el("toggle-label").textContent = "Detener conversación";
  el("fallback").hidden = true; el("end-chat").hidden = true; el("local-help").hidden = true;
  beginListen();
});
el("end-chat").addEventListener("click", stop);
el("text-form").addEventListener("submit", event => {
  event.preventDefault();
  const value = el("text-input").value.trim();
  if (!value) return;
  el("text-input").value = "";
  if (!active) { active = true; topic = "mood"; greeted = true; }
  paused = true; el("toggle-label").textContent = "Reintentar micrófono";
  el("end-chat").hidden = false; respond(value);
});
window.addEventListener("pagehide", stop);
if (location.protocol === "file:") {
  el("local-help").hidden = false;
  el("status").textContent = "Para conversar, usa la versión localhost.";
}

