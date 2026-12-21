// Local model workers are created only after the user chooses the natural mode.
function lockyWorker(source) {
  const url = URL.createObjectURL(new Blob([source], {type:"text/javascript"}));
  try { return new Worker(url, {type:"module"}); }
  finally { URL.revokeObjectURL(url); }
}

class LockyLocalAI {
  constructor({onStatus, onReady, onError}) {
    Object.assign(this,{onStatus,onReady,onError}); this.worker=null; this.ready=false; this.job=null; this.nextId=0;
  }
  prepare() {
    if (this.ready) { this.onReady(); return; }
    if (this.worker) return;
    try {
      this.worker=lockyWorker(window.LOCKY_LANGUAGE_WORKER);
      this.worker.onmessage=({data})=>{
        if (data.type==="progress") this.onStatus("Preparando conversación local · "+data.progress+" %");
        if (data.type==="ready") { this.ready=true; this.onReady(); }
        if (data.type==="load-error") { this.dispose(); this.onError("No se pudo preparar la conversación local."); }
        const job=this.job;
        if (!job || data.id!==job.id) return;
        if (data.type==="delta") job.delta(data.text);
        if (data.type==="done") { this.job=null; job.done(); }
        if (data.type==="generation-error") { this.job=null; job.error(); }
      };
      this.worker.onerror=()=>{ const job=this.job; this.dispose(); if(job) job.error(); else this.onError("No se pudo iniciar el modelo de conversación."); };
      this.worker.postMessage({type:"load"});
    } catch { this.dispose(); this.onError("Este navegador no pudo iniciar la conversación local."); }
  }
  generate(messages, delta, done, error) {
    this.cancel();
    if (!this.ready) { error(); return; }
    const id=++this.nextId; this.job={id,delta,done,error};
    this.worker.postMessage({type:"generate",id,messages});
  }
  cancel() {
    if (this.job) this.worker?.postMessage({type:"cancel",id:this.job.id});
    this.job=null;
  }
  dispose() { this.cancel(); this.worker?.terminate(); this.worker=null; this.ready=false; }
}

class LockyLocalSpeaker {
  constructor(options) {
    Object.assign(this,options);
    this.worker=null; this.ready=false; this.token=0; this.serial=0; this.requests=new Map();
    this.voiceId="es_MX-claude-high";
    this.synthTail=Promise.resolve(); this.playTail=Promise.resolve(); this.buffer=""; this.open=false;
  }
  prepare() {
    if (this.ready) { this.onReady(); return; }
    if (this.worker) return;
    try {
      this.worker=lockyWorker(window.LOCKY_SPEECH_WORKER);
      this.worker.onmessage=({data})=>{
        if (data.type==="progress") this.onStatus("Preparando voz natural · "+data.progress+" %");
        if (data.type==="ready") { this.ready=true; this.greeting=data.greeting; this.loadedVoice=data.voiceId; this.onReady(); }
        if (data.type==="load-error") { this.dispose(); this.onError("No se pudo preparar la voz natural."); }
        const req=this.requests.get(data.id);
        if (!req) return;
        if (data.type==="audio" || data.type==="speech-error") {
          this.requests.delete(data.id); clearTimeout(req.timer);
          data.type==="audio" ? req.resolve(data.audio) : req.resolve(null);
        }
      };
      this.worker.onerror=()=>{ const wasReady=this.ready; this.dispose(); if(!wasReady) this.onError("No se pudo iniciar la voz natural."); };
      this.worker.postMessage({type:"load",voiceId:this.voiceId});
    } catch { this.dispose(); this.onError("Este navegador no pudo iniciar la voz natural."); }
  }
  synthesize(text) {
    if (!this.ready || !this.worker) return Promise.resolve(null);
    if (text==="Hola, soy Locky. ¿Cómo te sientes hoy?" && this.greeting) return Promise.resolve(this.greeting);
    return new Promise(resolve=>{
      const id=++this.serial;
      const timer=setTimeout(()=>{this.requests.delete(id); resolve(null);},60000);
      this.requests.set(id,{resolve,timer}); this.worker.postMessage({type:"speak",id,text});
    });
  }
  unlock() {
    try {
      const Context=window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      if (!this.audioContext || this.audioContext.state==="closed") this.audioContext=new Context();
      if (this.audioContext.state==="suspended") this.audioContext.resume().catch(()=>{});
    } catch {}
  }
  begin({continuous=false}={}) { this.cancel(); this.open=true; this.continuous=continuous; }
  append(text) {
    if (!this.open) return;
    if (!this.buffer && text==="Hola, soy Locky. ¿Cómo te sientes hoy?") {this.enqueue(text);return;}
    this.buffer+=text;
    if (this.continuous) return;
    while (true) {
      const end=this.buffer.match(/[.!?…](?:[”"»)]*)\s+/);
      let cut=end ? end.index+end[0].length : 0;
      if (!cut && this.buffer.length>140) {
        const comma=this.buffer.lastIndexOf(", ",140);
        const space=this.buffer.lastIndexOf(" ",140);
        cut=(comma>65 ? comma+2 : space>65 ? space+1 : 0);
      }
      if (!cut) break;
      const sentence=this.buffer.slice(0,cut).trim(); this.buffer=this.buffer.slice(cut);
      if (sentence) this.enqueue(sentence);
    }
  }
  enqueue(text) {
    const token=this.token;
    const sound=this.synthTail.then(()=>token===this.token ? this.synthesize(text) : null).catch(()=>null);
    this.synthTail=sound.then(()=>{});
    this.playTail=this.playTail.then(async()=>{
      const blob=await sound; if (token!==this.token) return;
      this.onStart();
      if (blob) {
        try { await this.playBlob(blob,token); return; } catch {}
      }
      if (token===this.token) {
        this.onFallback?.();
        const ok=await this.browserSpeak(text, fn=>{this.stopPlayback=fn;});
        if (!ok && token===this.token) this.onPlaybackError?.();
      }
    }).catch(()=>{});
  }
  async playBlob(blob,token) {
    const ctx=this.audioContext;
    if (ctx?.state==="running" && blob?.arrayBuffer) {
      try {
        const buffer=await ctx.decodeAudioData(await blob.arrayBuffer());
        if (token!==this.token) return;
        await new Promise((resolve,reject)=>{
          const source=ctx.createBufferSource();source.buffer=buffer;source.connect(ctx.destination);
          let settled=false;
          const finish=()=>{if(settled)return;settled=true;source.onended=null;source.disconnect();
            this.stopPlayback=null;resolve();};
          this.stopPlayback=()=>{try{source.stop();}catch{}finish();};
          source.onended=finish;
          try{source.start();}catch(error){source.onended=null;source.disconnect();this.stopPlayback=null;reject(error);}
        });
        return;
      } catch {}
    }
    if (token!==this.token) return;
    return this.playElement(blob);
  }
  playElement(blob) {
    return new Promise((resolve,reject)=>{
      const url=URL.createObjectURL(blob), audio=new Audio(url); let settled=false;
      const finish=err=>{
        if (settled) return; settled=true;
        audio.onended=null; audio.onerror=null; audio.pause(); URL.revokeObjectURL(url);
        this.stopPlayback=null; err ? reject(err) : resolve();
      };
      this.stopPlayback=()=>finish(); audio.onended=()=>finish(); audio.onerror=()=>finish(Error("audio"));
      audio.play().catch(finish);
    });
  }
  finish() {
    if (!this.open) return;
    if (this.buffer.trim()) this.enqueue(this.buffer.trim());
    this.buffer=""; this.open=false;
    const token=this.token; this.playTail.then(()=>{if(token===this.token) this.onIdle();});
  }
  cancel() {
    this.token++; this.open=false; this.buffer="";
    this.stopPlayback?.(); this.stopPlayback=null;
    this.playTail=Promise.resolve();
  }
  dispose() {
    this.cancel(); this.worker?.terminate(); this.worker=null; this.ready=false; this.greeting=null;
    for (const req of this.requests.values()) {clearTimeout(req.timer);req.resolve(null);}
    this.requests.clear(); this.synthTail=Promise.resolve();
    this.audioContext?.close().catch(()=>{});this.audioContext=null;
  }
}
window.LockyLocalAI=LockyLocalAI;
window.LockyLocalSpeaker=LockyLocalSpeaker;
