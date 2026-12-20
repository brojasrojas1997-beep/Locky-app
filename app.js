const el = id => document.getElementById(id);
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const synth = window.speechSynthesis;
let active = false, ready = false, speaking = false, listening = false;
let recognition = null, retry = null, watchdog = null, breathTimer = null, turn = 0, topic = "mood";
const normalize = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function display(label, mode = "") {
  el("status").textContent = label;
  el("stage").className = "stage" + (mode ? " " + mode : "");
}
function clearTimers() { clearTimeout(retry); clearTimeout(watchdog); }
function stop() {
  active = false; ready = false; speaking = false; listening = false; turn++;
  clearTimers(); clearTimeout(breathTimer);
  if (synth) synth.cancel();
  if (recognition) { try { recognition.abort(); } catch {} }
  el("toggle").setAttribute("aria-pressed", "false");
  el("toggle-label").textContent = "Hablar con Locky";
  display("Toca para conversar");
}
function scheduleListen() {
  clearTimeout(retry);
  if (!active || !ready || speaking || listening || !recognition || topic === "breath") return;
  retry = setTimeout(() => {
    if (!active || !ready || speaking || listening) return;
    try { recognition.start(); }
    catch { display("No se pudo iniciar el micrófono. Intenta de nuevo."); stop(); }
  }, 350);
}
function speak(text) {
  const id = ++turn;
  el("caption").textContent = text;
  if (recognition && listening) { try { recognition.abort(); } catch {} }
  clearTimers();
  if (!active || !synth || !window.SpeechSynthesisUtterance) {
    speaking = false;
    display("La voz de salida no está disponible.");
    scheduleListen(); return;
  }
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "es-ES"; utterance.rate = 0.92;
  const voices = synth.getVoices();
  const voice = voices.find(v => /^es/i.test(v.lang) && v.localService) || voices.find(v => /^es/i.test(v.lang));
  if (voice) utterance.voice = voice;
  speaking = true; display("Locky está hablando", "speaking");
  const finish = () => {
    if (id !== turn) return;
    clearTimeout(watchdog); speaking = false;
    display(ready ? "Te escucho" : !recognition ? "Reconocimiento de voz no disponible" : "Esperando permiso del micrófono", ready ? "listening" : "");
    scheduleListen();
  };
  utterance.onend = finish;
  utterance.onerror = () => {
    if (id !== turn) return;
    finish(); el("status").textContent = "No se pudo reproducir la voz. Revisa el volumen y la voz del navegador.";
  };
  watchdog = setTimeout(finish, Math.max(12000, text.length * 140));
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
if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = "es-ES"; recognition.continuous = false; recognition.interimResults = false;
  recognition.onstart = () => { listening = true; if (!active || speaking) { try { recognition.abort(); } catch {} } else display("Te escucho", "listening"); };
  recognition.onresult = event => {
    if (active && !speaking) {
      const result = event.results[event.resultIndex];
      if (result && result.isFinal) respond(result[0].transcript);
    }
  };
  recognition.onerror = event => {
    listening = false;
    if (["not-allowed","service-not-allowed","audio-capture","network"].includes(event.error)) {
      stop(); display("Micrófono o reconocimiento no disponible. Revisa el permiso del navegador.");
      el("fallback").hidden = false;
    }
  };
  recognition.onend = () => { listening = false; scheduleListen(); };
}
el("toggle").addEventListener("click", async () => {
  if (active) { stop(); return; }
  active = true; topic = "mood";
  el("toggle").setAttribute("aria-pressed", "true");
  el("toggle-label").textContent = "Detener conversación";
  speak("Hola, soy Locky. ¿Cómo te sientes hoy?");
  if (!recognition || !navigator.mediaDevices?.getUserMedia) {
    display("Este navegador no permite escuchar el micrófono. Prueba otro navegador.");
    el("fallback").hidden = false; return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({audio:true});
    stream.getTracks().forEach(track => track.stop());
    if (!active) return;
    ready = true; scheduleListen();
  } catch {
    if (!active) return;
    stop(); display("Permite el micrófono en el navegador para conversar.");
    el("fallback").hidden = false;
  }
});
el("text-form").addEventListener("submit", event => {
  event.preventDefault();
  const value = el("text-input").value.trim();
  if (!value) return;
  el("text-input").value = "";
  if (!active) { active = true; el("toggle-label").textContent = "Detener conversación"; el("toggle").setAttribute("aria-pressed","true"); }
  respond(value);
});
window.addEventListener("pagehide", stop);

