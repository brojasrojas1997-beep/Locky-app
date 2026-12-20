const $ = id => document.getElementById(id);
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const synth = window.speechSynthesis;
let enabled = false, speaking = false, listening = false, recognition = null;
let current = "welcome", lastPrompt = "Hola, soy Locky. ¿Cómo te sientes hoy?";
let generation = 0, restart = null, breathTimer = null;
const normalize = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function state(label, mode = "") {
  $("status-text").textContent = label;
  $("stage").className = "stage" + (mode ? " " + mode : "");
}
function clearRestart() { clearTimeout(restart); restart = null; }
function listen() {
  if (!enabled || speaking || listening || !recognition) return;
  try { recognition.start(); }
  catch { if (enabled) restart = setTimeout(listen, 500); }
}
function say(text) {
  lastPrompt = text;
  $("prompt").textContent = text;
  $("hint").textContent = "";
  clearRestart();
  const token = ++generation;
  if (recognition && listening) { try { recognition.abort(); } catch {} }
  if (synth) synth.cancel();
  speaking = false;
  if (!enabled || !synth || !window.SpeechSynthesisUtterance) {
    state(enabled && recognition ? "Escuchando" : "Listo", enabled && recognition ? "listening" : "");
    if (enabled) restart = setTimeout(listen, 400);
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "es-ES"; utterance.rate = 0.9; utterance.pitch = 1.08;
  const voices = synth.getVoices();
  const voice = voices.find(v => /^es[-_]/i.test(v.lang) && v.localService) || voices.find(v => /^es/i.test(v.lang));
  if (voice) utterance.voice = voice;
  speaking = true; state("Locky está hablando", "speaking");
  const finish = () => {
    if (token !== generation) return;
    speaking = false;
    state(enabled && recognition ? "Te escucho" : "Listo", enabled && recognition ? "listening" : "");
    if (enabled) restart = setTimeout(listen, 450);
  };
  utterance.onend = finish; utterance.onerror = finish;
  synth.speak(utterance);
}
function stop() {
  enabled = false; speaking = false; generation++;
  clearRestart(); clearInterval(breathTimer); breathTimer = null;
  if (synth) synth.cancel();
  if (recognition) { try { recognition.abort(); } catch {} }
  listening = false;
  $("toggle-text").textContent = "Hablar con Locky";
  $("notice").textContent = "Micrófono detenido.";
  state("En pausa");
}
if (Recognition) {
  recognition = new Recognition();
  recognition.lang = "es-ES"; recognition.continuous = false; recognition.interimResults = false;
  recognition.onstart = () => {
    listening = true;
    if (!enabled || speaking) { try { recognition.abort(); } catch {} return; }
    state("Te escucho", "listening");
    $("notice").textContent = "Habla cuando quieras. Di «pausa» para detener el micrófono.";
  };
  recognition.onresult = event => {
    if (!enabled || speaking) return;
    const result = event.results[event.resultIndex];
    if (result && result.isFinal) respond(result[0].transcript);
  };
  recognition.onerror = event => {
    if (["not-allowed","service-not-allowed","audio-capture"].includes(event.error)) {
      stop(); state("Micrófono no disponible");
      $("notice").textContent = "Revisa el permiso del micrófono o usa la alternativa de texto.";
      $("fallback").open = true;
    } else if (event.error === "network") {
      stop(); state("Voz no disponible");
      $("notice").textContent = "El reconocimiento de voz necesita conexión en este navegador.";
      $("fallback").open = true;
    }
  };
  recognition.onend = () => {
    listening = false;
    if (enabled && !speaking) { clearRestart(); restart = setTimeout(listen, 500); }
  };
}
function askWelcome() {
  current = "mood";
  say("Hola, soy Locky. ¿Cómo te sientes hoy? Puedes decir tranquilo, triste, ansioso o lo que te salga.");
}
function respond(raw) {
  const t = normalize(raw.trim());
  if (!t) return;
  if (/^(pausa|detente|para|parar|silencio|adios)$/.test(t)) { stop(); $("prompt").textContent = "Tomamos una pausa."; return; }
  if (/^(repite|repetir|otra vez)$/.test(t)) { say(lastPrompt); return; }
  if (/suicid|matarme|hacerme dano|quitarme la vida|no quiero vivir|autolesion/.test(t)) {
    current = "support";
    say("Siento que estés pasando por esto. Si estás en peligro inmediato, llama a emergencias de tu país o acude a urgencias. Contacta ahora a alguien de confianza si puedes. ¿Puedes estar con alguien en este momento?");
    return;
  }
  if (/respirar|respiracion|ansiedad|ansioso|panico|nervios/.test(t) && current !== "breathing") {
    current = "breath-offer";
    say("Podemos hacer una pausa de respiración suave. ¿Quieres probar conmigo? Di sí o no.");
    return;
  }
  if (current === "breath-offer") {
    if (/\b(si|vale|claro|quiero|ok)\b/.test(t)) {
      current = "breathing"; breathSequence(); return;
    }
    current = "mood"; say("Está bien. ¿Qué te ayudaría más en este momento?"); return;
  }
  if (/ayuda|apoyo|profesional|terapeuta/.test(t)) {
    current = "support";
    say("Puede ayudarte hablar con una persona de confianza o un profesional de salud mental. Si estás en peligro inmediato, llama a emergencias de tu país. Puedes encontrar líneas de ayuda en find a helpline punto com. ¿Quieres seguir conversando?");
    return;
  }
  if (current === "mood") {
    current = "detail";
    say("Gracias por contármelo. ¿Qué crees que ha influido en cómo te sientes hoy?");
  } else if (current === "detail") {
    current = "next";
    say("Gracias por compartirlo. ¿Prefieres respirar conmigo, buscar apoyo o seguir conversando?");
  } else if (current === "next") {
    current = "detail";
    say("Podemos seguir a tu ritmo. ¿Qué necesitas en este momento?");
  } else {
    current = "mood"; say("Te escucho. ¿Cómo te sientes ahora?");
  }
}
function breathSequence() {
  clearInterval(breathTimer);
  let step = 0;
  function next() {
    if (current !== "breathing") { clearInterval(breathTimer); return; }
    if (step >= 6) {
      clearInterval(breathTimer); breathTimer = null; current = "next";
      say("Terminamos la pausa. ¿Cómo te sientes ahora?"); return;
    }
    say(step % 2 === 0 ? "Inhala suavemente." : "Exhala despacio.");
    step++;
  }
  next(); breathTimer = setInterval(next, 4000);
}
$("toggle").addEventListener("click", () => {
  if (enabled) { stop(); return; }
  enabled = true; $("toggle-text").textContent = "Detener voz";
  if (!recognition) {
    $("notice").textContent = "Este navegador no reconoce voz. Puedes responder por texto.";
    $("fallback").open = true;
  } else $("notice").textContent = "Permite el micrófono cuando tu navegador lo solicite.";
  askWelcome();
});
$("repeat").addEventListener("click", () => {
  if (!enabled) { enabled = true; $("toggle-text").textContent = "Detener voz"; }
  say(lastPrompt);
  if (!recognition) $("fallback").open = true;
});
$("text-form").addEventListener("submit", event => {
  event.preventDefault();
  const value = $("text-input").value.trim();
  if (!value) return;
  $("text-input").value = "";
  respond(value);
});
if (!recognition) {
  $("notice").textContent = "El reconocimiento de voz no está disponible en este navegador.";
  $("fallback").open = true;
}
window.addEventListener("pagehide", stop);

