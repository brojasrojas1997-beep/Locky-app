const el = id => document.getElementById(id);
const synth = window.speechSynthesis;
const normalize = text => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
let active = false, speaking = false, panelOpen = false, topic = "mood", turn = 0;
let watchdog = null, breathTimer = null, micCheck = null, ignoreUntil = 0, browserStop=null;
let mode="natural", preparing=false, speechFallback=false;
let thinking=false, previewing=false, playbackFailed=false, lastSpeech=0, conversationHistory=[], remoteReply="", remoteResponse=null;
const instructions = `Eres Locky, un compañero de conversación en español. Responde al último mensaje con una o dos frases cálidas y sencillas. Conserva el tema. Haz como máximo una pregunta. No diagnostiques ni recomiendes medicamentos. No digas que eres humano o terapeuta. Evita listas.`;
const crisisPattern=/suicid|matarme|hacerme dano|quitarme la vida|no quiero vivir|autolesion|quiero morir|me quiero morir|quitarme de en medio/;
const conversation=new LockyConversation();
function remember(user,reply) {
  conversationHistory.push({role:"user",content:user.slice(0,1200)},{role:"assistant",content:reply});
  conversationHistory=conversationHistory.slice(-12);
}
function display(label, mode = "") {
  el("status").textContent = label;
  el("stage").className = "stage" + (mode ? " " + mode : "");
}
async function localSpanishVoice() {
  if (!synth) return null;
  const select=()=>synth.getVoices().filter(v=>v.localService && /^es(?:-|_)/i.test(v.lang))
    .sort((a,b)=>(/natural|neural|premium|enhanced/i.test(b.name)?2:0)-(/natural|neural|premium|enhanced/i.test(a.name)?2:0))[0];
  let voice=select();
  if (!voice && synth.addEventListener) {
    await new Promise(resolve=>{
      let timer;
      const done=()=>{clearTimeout(timer);synth.removeEventListener("voiceschanged",done);resolve();};
      synth.addEventListener("voiceschanged",done,{once:true});timer=setTimeout(done,1000);
    });
    voice=select();
  }
  return voice || null;
}
function browserSpeak(text, registerStop) {
  return new Promise(resolve=>{
    if (!synth || !window.SpeechSynthesisUtterance) { resolve(false); return; }
    let finished=false, timer;
    const finish=ok=>{if(finished)return;finished=true;clearTimeout(timer);resolve(ok);};
    registerStop(()=>{synth.cancel();finish(false);});
    localSpanishVoice().then(voice=>{
      if (finished) return;
      if (!voice) {el("voice-engine").textContent="Sin voz española local · respuesta en pantalla";finish(false);return;}
      const u=new SpeechSynthesisUtterance(text);u.lang=voice.lang;u.voice=voice;u.rate=.97;
      u.onend=()=>finish(true);u.onerror=()=>finish(false);
      timer=setTimeout(()=>{synth.cancel();finish(false);},Math.max(12000,text.length*180));
      synth.speak(u);
    }).catch(()=>finish(false));
  });
}
const ai=new LockyLocalAI({
  onStatus: text=>{if(preparing) display(text);},
  onReady: ()=>checkPrepared(),
  onError: text=>{preparing=false;el("voice-choice").disabled=false;el("voice-action").disabled=false;
    el("voice-action").textContent="Reintentar modo natural";display(text+" Puedes usar el modo ligero.");}
});
const speaker=new LockyLocalSpeaker({
  onStatus: text=>{if(preparing) display(text);},
  onReady: ()=>{
    if (speaker.loadedVoice) {el("voice-choice").value=speaker.loadedVoice;speaker.voiceId=speaker.loadedVoice;}
    checkPrepared();
  },
  onError: ()=>{speechFallback=true;checkPrepared();},
  onStart: ()=>{if(!speaking)lastSpeech=Date.now();speaking=true;thinking=false;
    el("interrupt").hidden=false;display("Locky está hablando", "speaking");},
  onPlaybackError: ()=>{playbackFailed=true;},
  onIdle: ()=>{speaking=false;thinking=false;ignoreUntil=Date.now()+650;
    el("interrupt").hidden=true;el("replay").hidden=false;
    if (previewing) {
      previewing=false;el("voice-action").disabled=false;el("voice-preview").disabled=false;
      el("replay").hidden=true;
      display(playbackFailed ? "No se pudo reproducir la muestra. Intenta probarla otra vez." : "Muestra terminada. Puedes activar el micrófono.");return;
    }
    display(playbackFailed ? "No se pudo reproducir la voz. Pulsa Oír respuesta para intentarlo otra vez." : "Te escucho", "listening");},
  onFallback: ()=>{el("voice-engine").textContent="Voz del navegador · conversación local";},
  browserSpeak
});
const realtime=new LockyRealtime({
  onState: state=>{
    if (!active || mode!=="realtime") return;
    speaking=state==="speaking"; thinking=state==="thinking";
    if (thinking) {remoteReply="";remoteResponse=null;}
    el("interrupt").hidden=!(speaking || thinking);
    display(speaking ? "Locky está hablando" : thinking ? "Locky está pensando" : "Te escucho",
      speaking ? "speaking" : thinking ? "thinking" : "listening");
  },
  onHeard: text=>{if(!text)return;el("heard").textContent="Te oí decir: "+text;el("heard").hidden=false;},
  onDelta: (text,id)=>{
    if (remoteResponse!==id) {remoteResponse=id;remoteReply="";}
    remoteReply+=text;el("caption").textContent=remoteReply;el("caption").className="caption-visible";
  },
  onBlocked: ()=>{el("audio-resume").hidden=false;display("Pulsa Reproducir audio para oír a Locky.");},
  onError: message=>{
    active=false;speaking=false;thinking=false;panelOpen=true;mode="natural";
    el("voice-panel").hidden=false;el("end-chat").hidden=false;el("interrupt").hidden=true;
    el("audio-resume").hidden=true;el("voice-engine").hidden=true;
    el("toggle-label").textContent="Cerrar preparación";el("toggle").setAttribute("aria-pressed","false");
    display(message);
  }
});
function checkPrepared() {
  if (!preparing || !panelOpen) return;
  if (voice.ready && (mode==="light" || (ai.ready && (speaker.ready || speechFallback)))) {
    preparing=false; el("voice-action").disabled=false;
    el("voice-choice").disabled=false;
    el("voice-action").textContent="Activar micrófono";
    el("voice-preview").hidden=mode!=="natural";
    display(speechFallback && mode==="natural" ? "Conversación preparada. Se usará la voz del navegador." : "Conversación preparada.");
  }
}
function prepareConversation(selected) {
  mode=selected; preparing=true; speechFallback=false;
  el("voice-choice-label").hidden=mode==="light";
  el("voice-choice").disabled=true;
  if (mode==="natural") speaker.voiceId=el("voice-choice").value || "es_MX-claude-high";
  el("voice-action").disabled=true; display("Preparando conversación…");
  if (mode==="light") {ai.dispose();speaker.dispose();}
  if (!voice.ready) voice.prepare();
  if (mode==="natural") {ai.prepare();speaker.prepare();}
  checkPrepared();
}
const voice = new LockyVoice({
  isBusy: () => speaking || thinking || Date.now() < ignoreUntil,
  canInterrupt: () => speaking && Date.now()-lastSpeech>900,
  onInterrupt: () => interruptConversation(true),
  onStatus: text => display(text, active && !speaking ? "listening" : ""),
  onText: text => {
    if (!active || speaking || thinking) return;
    el("heard").textContent = "Te oí decir: " + text;
    el("heard").hidden = false;
    try { handleUser(text); }
    catch {
      ++turn;thinking=false;ai.cancel();speaker.cancel();mode="light";
      try {respond(text);} catch {
        display("Recibí tu voz, pero no pude preparar la respuesta.");
        el("fallback").hidden=false;
      }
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
    el("send-phrase").disabled = speaking || thinking || voice.processing || state === "paused";
  },
  onReady: () => {
    checkPrepared();
  },
  onError: message => {
    active = false; speaking = false; thinking=false; preparing=false; turn++; clearTimeout(watchdog); clearTimeout(micCheck);
    el("voice-choice").disabled=false;
    ai.dispose(); speaker.dispose();
    if (synth) synth.cancel();
    el("voice-panel").hidden = false; panelOpen = true;
    el("voice-meter").hidden = true;
    el("voice-action").disabled = false;
    el("voice-action").textContent = "Preparar conversación natural";
    el("toggle-label").textContent = "Cerrar preparación";
    el("toggle").setAttribute("aria-pressed","false");
    el("fallback").hidden = false; el("end-chat").hidden = false;
    display(message);
  }
});
function stop() {
  active = false; speaking = false; thinking=false; previewing=false; panelOpen = false; turn++;
  realtime.stop();
  if (preparing) {ai.dispose();speaker.dispose();} else {ai.cancel();speaker.cancel();}
  preparing=false; conversationHistory=[];conversation.reset();remoteReply="";remoteResponse=null;
  clearTimeout(watchdog); clearTimeout(breathTimer); clearTimeout(micCheck);
  voice.stop(); voice.cancelLoad();
  browserStop?.();browserStop=null;
  if (synth) synth.cancel();
  el("toggle").setAttribute("aria-pressed","false");
  el("toggle-label").textContent = "Hablar con Locky";
  el("voice-panel").hidden = true; el("end-chat").hidden = true; el("fallback").hidden = true;
  el("voice-meter").hidden = true; el("heard").hidden = true;
  el("send-phrase").hidden = true;
  el("caption").className = "sr"; el("replay").hidden = true;
  el("interrupt").hidden=true; el("voice-engine").hidden=true;
  el("cloud-consent").hidden=true;el("audio-resume").hidden=true;
  el("voice-preview").hidden=true;el("voice-preview").disabled=false;
  el("voice-choice").disabled=false;
  display("Toca para conversar");
}
function speak(text) {
  if (mode!=="natural") { speakBrowser(text); return; }
  ++turn; thinking=true; speaking=false;playbackFailed=false;
  el("caption").textContent=text; el("caption").className="caption-visible";
  el("interrupt").hidden=false; display("Preparando voz…", "thinking");
  speaker.begin({continuous:true}); speaker.append(text); speaker.finish();
}
function speakBrowser(text) {
  browserStop?.();browserStop=null;
  const id = ++turn;
  el("caption").textContent = text;
  el("caption").className = "caption-visible";
  clearTimeout(watchdog);
  speaking=true;lastSpeech=Date.now();display("Locky está hablando","speaking");
  el("interrupt").hidden=false;
  browserSpeak(text,fn=>{browserStop=fn;}).then(ok=>{
    if (id!==turn) return;
    browserStop=null;speaking=false;ignoreUntil=Date.now()+650;
    el("replay").hidden=false;el("interrupt").hidden=true;
    display(ok ? "Te escucho" : "No se pudo reproducir la voz. La respuesta está en pantalla.", "listening");
  });
}
function interruptConversation(automatic=false) {
  if (previewing) {
    ++turn;ai.cancel();speaker.cancel();previewing=false;speaking=false;thinking=false;
    el("voice-action").disabled=false;el("voice-preview").disabled=false;el("interrupt").hidden=true;
    display("Muestra interrumpida.");return;
  }
  if (!active || (!speaking && !thinking)) return;
  if (mode==="realtime") {realtime.interrupt();return;}
  ++turn; ai.cancel(); speaker.cancel(); browserStop?.();browserStop=null;if(synth) synth.cancel();
  clearTimeout(watchdog); speaking=false; thinking=false;
  ignoreUntil=Date.now()+(automatic?0:180);
  el("interrupt").hidden=true; display("Te escucho", "listening");
}
function handleUser(text) {
  const t=normalize(text.trim());
  if (!t) return;
  if (/^(para|pausa|detente|silencio|adios|parar|repite|repetir|otra vez)$/.test(t)
      || crisisPattern.test(t) || /respirar|respiracion/.test(t)
      || (topic==="offer" && /^(si|vale|claro|quiero|ok)$/.test(t))) {
    respond(text); return;
  }
  const guided=conversation.tryReply(text);
  if (guided) {remember(text,guided);topic="detail";speak(guided);return;}
  if (mode!=="natural" || !ai.ready) {
    const reply=conversation.fallback();remember(text,reply);speak(reply);return;
  }
  const id=++turn; let reply="";
  thinking=true; speaking=false;
  el("caption").textContent=""; el("caption").className="caption-visible";
  el("interrupt").hidden=false; display("Locky está pensando", "thinking");
  ai.generate([{role:"system",content:instructions},...conversationHistory,{role:"user",content:text.slice(0,1200)}], chunk=>{
    if (id!==turn || !active) return;
    reply+=chunk.replace(/[*_`#]/g,"");
  },()=>{
    if (id!==turn || !active) return;
    const final=lockyRelevant(text,reply) ? reply.trim() : conversation.fallback();
    remember(text,final);thinking=false;speak(final);
  },()=>{
    if (id!==turn || !active) return;
    thinking=false;const final=conversation.fallback();remember(text,final);speak(final);
  });
}
function respond(raw) {
  const t = normalize(raw.trim());
  if (!t) return;
  if (/^(para|pausa|detente|silencio|adios|parar)$/.test(t)) { stop(); return; }
  if (/^(repite|repetir|otra vez)$/.test(t)) { speak(el("caption").textContent); return; }
  if (crisisPattern.test(t)) {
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
  mode="natural"; speechFallback=false;
  const ready=voice.ready && ai.ready && speaker.ready;
  el("voice-action").textContent = ready ? "Activar micrófono" : "Preparar conversación natural";
  el("light-action").hidden=false;
  el("voice-choice-label").hidden=false;el("voice-choice").disabled=false;
  el("voice-preview").hidden=!ready;
  el("toggle-label").textContent = "Cerrar preparación";
  display("Elige cómo quieres conversar.");
});
el("voice-choice").addEventListener("change",()=>{
  if (preparing || active || previewing) return;
  speaker.dispose();speechFallback=false;
  speaker.voiceId=el("voice-choice").value;
  el("voice-preview").hidden=true;el("voice-action").disabled=false;
  el("voice-action").textContent=voice.ready && ai.ready ? "Preparar voz elegida" : "Preparar conversación natural";
  display("Voz elegida. Pulsa para prepararla.");
});
el("voice-action").addEventListener("click", async () => {
  const ready=voice.ready && (mode==="light" || (ai.ready && (speaker.ready || speechFallback)));
  if (!ready) { prepareConversation(mode); return; }
  speaker.unlock?.();
  el("voice-action").disabled = true;
  const ok = await voice.start();
  if (!ok) { el("voice-action").disabled = false; return; }
  active=true; panelOpen=false; topic="mood";
  el("voice-panel").hidden=true; el("end-chat").hidden=true; el("fallback").hidden=true;
  el("voice-meter").hidden=false; el("send-phrase").hidden=false;
  el("mic-state").textContent="Micrófono activo · esperando tu voz";
  el("voice-engine").hidden=false;
  el("voice-engine").textContent=mode==="light" ? "Modo ligero · respuestas guiadas" : speechFallback ? "Voz del navegador · conversación local" : "Voz natural · conversación local";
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
el("light-action").addEventListener("click",()=>{
  if (previewing) interruptConversation();
  el("voice-preview").hidden=true;
  prepareConversation("light");
  el("voice-action").disabled=!voice.ready;
  el("voice-action").textContent=voice.ready ? "Activar micrófono" : "Preparando reconocimiento…";
});
el("voice-preview").addEventListener("click",()=>{
  if (!ai.ready || previewing || active) return;
  speaker.unlock?.();
  previewing=true;thinking=true;speaking=false;playbackFailed=false;
  ++turn;
  el("voice-action").disabled=true;el("voice-preview").disabled=true;
  el("interrupt").hidden=false;
  const sample=new LockyConversation().tryReply("Hoy tuve un día difícil.");
  el("caption").textContent=sample;el("caption").className="caption-visible";
  display("Preparando una muestra…","thinking");
  speaker.begin({continuous:true});speaker.append(sample);speaker.finish();
});
el("realtime-action").addEventListener("click",()=>{
  if (previewing) interruptConversation();
  if (preparing) {preparing=false;voice.cancelLoad();ai.dispose();speaker.dispose();}
  el("voice-panel").hidden=true;el("cloud-consent").hidden=false;
  display("Confirma el uso de voz en línea.");
});
el("cloud-back").addEventListener("click",()=>{
  el("cloud-consent").hidden=true;el("voice-panel").hidden=false;display("Elige cómo quieres conversar.");
});
el("cloud-start").addEventListener("click",async()=>{
  if (active) return;
  mode="realtime";active=true;panelOpen=false;remoteReply="";remoteResponse=null;
  el("cloud-consent").hidden=true;el("end-chat").hidden=true;
  el("toggle-label").textContent="Detener conversación";el("toggle").setAttribute("aria-pressed","true");
  el("voice-engine").textContent="Voz en línea · OpenAI";el("voice-engine").hidden=false;
  display("Conectando la voz en línea…","thinking");
  await realtime.start();
});
el("audio-resume").addEventListener("click",()=>{
  realtime.resume()?.then(()=>{el("audio-resume").hidden=true;}).catch(()=>display("No se pudo reproducir el audio."));
});
el("end-chat").addEventListener("click", stop);
el("interrupt").addEventListener("click",()=>interruptConversation());
el("send-phrase").addEventListener("click", () => {
  if (!active || speaking || voice.processing) return;
  if (!voice.flush()) display("No recibí suficiente sonido. Acércate al micrófono e intenta de nuevo.");
});
el("replay").addEventListener("click", () => { if(active) {speaker.unlock?.();speak(el("caption").textContent);} });
el("text-form").addEventListener("submit", event => {
  event.preventDefault();
  const value=el("text-input").value.trim(); if(!value) return;
  el("text-input").value="";
  if (!active) {active=true;topic="mood";mode=ai.ready ? "natural" : "light";}
  handleUser(value);
});
window.addEventListener("pagehide", ()=>{stop();ai.dispose();speaker.dispose();});
if (["127.0.0.1","localhost"].includes(window.location?.hostname)) {
  fetch("/voice-config").then(r=>r.json()).then(config=>{
    if (config.realtime) el("realtime-action").hidden=false;
  }).catch(()=>{});
}

