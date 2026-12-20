const el = id => document.getElementById(id);
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const synth = window.speechSynthesis;
let active = false, speaking = false, listening = false, starting = false;
let recognition = null, retry = null, watchdog = null, startTimer = null, breathTimer = null;
let turn = 0, topic = "mood", greetingPending = false;
const normalize = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function display(label, mode = "") {
  el("status").textContent = label;
  el("stage").className = "stage" + (mode ? " " + mode : "");
}
function clearTimers() {
  clearTimeout(retry); clearTimeout(watchdog); clearTimeout(startTimer);
}
function stop() {
  active = false; speaking = false; listening = false; starting = false; turn++;
  clearTimers(); clearTimeout(breathTimer);
  const old = recognition; recognition = null;
  if (old) { try { old.abort(); } catch {} }
  if (synth) synth.cancel();
  el("toggle").setAttribute("aria-pressed", "false");
  el("toggle-label").textContent = "Hablar con Locky";
  display("Toca para conversar");
}
function fail(message) {
  stop(); display(message);
  el("fallback").hidden = false;
  el("local-help").hidden = location.protocol !== "file:";
}
function scheduleListen() {
  clearTimeout(retry);
  if (!active || speaking || listening || starting || recognition || topic === "breath") return;
  retry = setTimeout(beginListen, 450);
}
function beginListen() {
  if (!active || speaking || listening || starting || recognition || topic === "breath") return;
  if (!SpeechRecognition) { fail("Este navegador no ofrece reconocimiento de voz. Prueba Chrome o Edge en el equipo."); return; }
  let rec;
  try { rec = new SpeechRecognition(); } catch { fail("No se pudo iniciar el reconocimiento de voz."); return; }
  recognition = rec; starting = true;
  rec.lang = "es-ES"; rec.continuous = false; rec.interimResults = false;
  rec.onstart = () => {
    if (recognition !== rec || !active) return;
    clearTimeout(startTimer); starting = false; listening = true;
    if (greetingPending) {
      greetingPending = false;
      speak("Hola, soy Locky. ¿Cómo te sientes hoy?");
    } else display("Te escucho. Puedes hablar ahora.", "listening");
  };
  rec.onresult = event => {
    if (recognition !== rec || !active || speaking) return;
    const result = event.results[event.resultIndex];
    if (result && result.isFinal) respond(result[0].transcript);
  };
  rec.onerror = event => {
    if (recognition !== rec || !active) return;
    const errors = {
      "not-allowed":"El navegador no permitió la escucha. Revisa el permiso del micrófono.",
      "service-not-allowed":"El servicio de voz no está disponible en este navegador.",
      "audio-capture":"No se encontró un micrófono disponible.",
      "network":"El servicio de reconocimiento de voz no respondió.",
      "language-not-supported":"El reconocimiento no admite español en este navegador."
    };
    if (errors[event.error]) { fail(errors[event.error]); return; }
    if (event.error === "no-speech") display("No te oí. Intenta hablar de nuevo.", "listening");
  };
  rec.onend = () => {
    if (recognition !== rec) return;
    clearTimeout(startTimer); recognition = null; listening = false; starting = false;
    scheduleListen();
  };
  display("Iniciando el micrófono…");
  try {
    rec.start();
    startTimer = setTimeout(() => {
      if (recognition === rec && starting) fail("El reconocimiento no inició. Abre Locky desde localhost o prueba otro navegador.");
    }, 12000);
  } catch { fail("No se pudo iniciar la escucha. Prueba desde localhost."); }
}
function speak(text) {
  const id = ++turn;
  el("caption").textContent = text;
  clearTimeout(retry); clearTimeout(watchdog);
  if (!active || !synth || !window.SpeechSynthesisUtterance) {
    speaking = false; scheduleListen(); return;
  }
  speaking = true;
  if (recognition) { try { recognition.abort(); } catch {} }
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "es-ES"; utterance.rate = .92;
  const voices = synth.getVoices();
  const voice = voices.find(v => /^es/i.test(v.lang) && v.localService) || voices.find(v => /^es/i.test(v.lang));
  if (voice) utterance.voice = voice;
  display("Locky está hablando", "speaking");
  const finish = () => {
    if (id !== turn) return;
    clearTimeout(watchdog); speaking = false;
    display("Preparando la escucha…");
    scheduleListen();
  };
  utterance.onstart = () => {
    if (id !== turn) return;
    clearTimeout(watchdog);
    watchdog = setTimeout(finish, Math.max(15000, text.length * 160));
  };
  utterance.onend = finish;
  utterance.onerror = finish;
  watchdog = setTimeout(() => {
    if (id !== turn) return;
    synth.cancel(); finish();
  }, 3500);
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
  if (active) { stop(); return; }
  active = true; topic = "mood"; greetingPending = true;
  el("toggle").setAttribute("aria-pressed", "true");
  el("toggle-label").textContent = "Detener conversación";
  el("fallback").hidden = true; el("local-help").hidden = true;
  // Start recognition directly from the click so the browser can request permission.
  beginListen();
});
el("text-form").addEventListener("submit", event => {
  event.preventDefault();
  const value = el("text-input").value.trim();
  if (!value) return;
  el("text-input").value = "";
  if (!active) {
    active = true; topic = "mood";
    el("toggle-label").textContent = "Detener conversación";
    el("toggle").setAttribute("aria-pressed", "true");
  }
  respond(value);
});
window.addEventListener("pagehide", stop);
if (location.protocol === "file:") {
  el("local-help").hidden = false;
  el("status").textContent = "Para conversar, usa la versión localhost.";
}

