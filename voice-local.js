// Microphone audio stays in memory and is transcribed in a local worker.
window.LockyVoice = class {
  constructor({onStatus, onText, onReady, onError, onLevel=()=>{}, isBusy,
      canInterrupt=()=>false, onInterrupt=()=>{}}) {
    Object.assign(this,{onStatus,onText,onReady,onError,onLevel,isBusy,canInterrupt,onInterrupt});
    this.worker=null; this.ready=false; this.running=false; this.loading=false;
    this.recent=[]; this.recentSeconds=0; this.lastFrame=0; this.lastMeter=0;
    this.epoch=0; this.processing=false; this.resetSegment(); this.resetInterrupt();
  }
  resetSegment() { this.parts=[]; this.pre=[]; this.voiced=0; this.silence=0; this.total=0; }
  resetInterrupt() { this.interruptParts=[]; this.interruptSeconds=0; }
  prepare() {
    if (this.ready) { this.onReady(); return; }
    if (this.loading) return;
    try {
      if (!this.worker) {
        const url=URL.createObjectURL(new Blob([window.LOCKY_ASR_WORKER],{type:"text/javascript"}));
        this.worker=new Worker(url,{type:"module"}); URL.revokeObjectURL(url);
        this.worker.onmessage=({data})=>{
          if (data.type==="progress" && this.loading) this.onStatus("Descargando voz… "+Math.round(data.progress)+" %");
          if (data.type==="ready") { this.loading=false; this.ready=true; this.onReady(); }
          if (data.type==="text") {
            if (data.id!==this.epoch) return;
            this.processing=false;
            if (!this.running) return;
            this.onStatus("Te escucho. Puedes hablar ahora.");
            const text=(data.text||"").trim();
            if (text) this.onText(text);
            else this.onStatus("No entendí la frase. Intenta hablar de nuevo.");
          }
          if (data.type==="error" && (data.phase==="load" || data.id===this.epoch)) this.workerFailed(data.phase);
        };
        this.worker.onerror=()=>this.workerFailed("load");
      }
      this.loading=true; this.onStatus("Preparando reconocimiento de voz…");
      this.worker.postMessage({type:"load"});
    } catch { this.workerFailed("load"); }
  }
  workerFailed(phase) {
    this.stop();
    if (this.worker) this.worker.terminate();
    this.worker=null; this.loading=false; this.ready=false;
    this.onError(phase==="load"
      ? "No se pudo descargar o iniciar el modelo de voz. Comprueba tu conexión y vuelve a intentar."
      : "La transcripción falló. Puedes preparar la voz de nuevo.");
  }
  async start() {
    if (!this.ready || this.running) return false;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.onError("El micrófono no está disponible en esta página. Abre Locky por HTTPS en un navegador compatible."); return false;
    }
    const epoch=++this.epoch;
    try {
      const AudioContextClass=window.AudioContext||window.webkitAudioContext;
      if (!AudioContextClass) throw new Error("audio");
      const ctx=new AudioContextClass(); this.ctx=ctx;
      const resumed=ctx.resume().catch(()=>{});
      const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
      if (epoch!==this.epoch) { stream.getTracks().forEach(t=>t.stop()); if(ctx.state!=="closed") await ctx.close().catch(()=>{}); return false; }
      this.stream=stream;
      await Promise.race([resumed,new Promise(resolve=>setTimeout(resolve,3000))]);
      if (epoch!==this.epoch) return false;
      if (ctx.state!=="running") {
        this.stop(); this.onError("El sistema no inició la entrada de audio. Vuelve a activar el micrófono."); return false;
      }
      this.source=ctx.createMediaStreamSource(stream);
      this.processor=ctx.createScriptProcessor(4096,1,1);
      this.silent=ctx.createGain(); this.silent.gain.value=0;
      this.noise=.0015; this.running=true; this.processing=false; this.lastFrame=0;
      this.echoCancellation=stream.getAudioTracks()[0]?.getSettings?.().echoCancellation!==false;
      this.recent=[]; this.recentSeconds=0; this.resetSegment();
      this.processor.onaudioprocess=e=>this.audio(e.inputBuffer.getChannelData(0),ctx.sampleRate);
      this.source.connect(this.processor); this.processor.connect(this.silent); this.silent.connect(ctx.destination);
      stream.getAudioTracks().forEach(track=>{track.onended=()=>{if(this.running){this.stop();this.onError("El micrófono se desconectó.");}};});
      return true;
    } catch (error) {
      this.stop();
      this.onError(error?.name==="NotAllowedError" ? "El navegador no permitió el micrófono." : "No se pudo iniciar el micrófono.");
      return false;
    }
  }
  audio(input,rate) {
    if (!this.running) return;
    this.lastRate=rate;
    this.lastFrame=Date.now();
    const samples=new Float32Array(input);
    let energy=0; for (const x of samples) energy+=x*x;
    const rms=Math.sqrt(energy/samples.length), seconds=samples.length/rate;
    const threshold=Math.max(.004,Math.min(.035,this.noise*2.7));
    const voice=rms>threshold;
    const busy=this.isBusy();
    if (this.lastFrame-this.lastMeter>140) {
      this.lastMeter=this.lastFrame;
      this.onLevel({level:busy?0:Math.min(100,Math.round(100*Math.sqrt(rms/.06))),
        state:this.processing?"processing":busy?"paused":voice?"speech":rms>.0015?"sound":"quiet"});
    }
    if (this.processing || busy) {
      this.resetSegment(); this.recent=[]; this.recentSeconds=0;
      if (!this.processing && this.echoCancellation && this.canInterrupt() && rms>Math.max(.025,this.noise*5)) {
        this.interruptParts.push(samples); this.interruptSeconds+=seconds;
        if (this.interruptSeconds>=.56) {
          const parts=this.interruptParts, duration=this.interruptSeconds;
          this.resetInterrupt(); this.onInterrupt();
          if (!this.isBusy()) {this.parts=parts;this.voiced=duration;this.total=duration;}
        }
      } else this.resetInterrupt();
      return;
    }
    this.resetInterrupt();
    this.recent.push({samples,rms,seconds}); this.recentSeconds+=seconds;
    while(this.recentSeconds>8 && this.recent.length>1) this.recentSeconds-=this.recent.shift().seconds;
    if (!this.parts.length) {
      if (!voice) {
        this.noise=Math.max(.001,Math.min(.015,this.noise*.96+rms*.04));
        this.pre.push(samples); if(this.pre.length>3)this.pre.shift();
        return;
      }
      this.parts=this.pre.splice(0); this.total=this.parts.length*seconds;
    }
    this.parts.push(samples); this.total+=seconds;
    if (voice) { this.voiced+=seconds; this.silence=0; } else this.silence+=seconds;
    if (this.silence<1.15 && this.total<14) return;
    if (this.voiced<.32) { this.resetSegment(); return; }
    this.submit(this.parts,rate,this.silence);
  }
  flush() {
    if (!this.running || this.processing || this.isBusy()) return false;
    if (this.parts.length && this.voiced>=.12) {
      this.submit(this.parts, this.lastRate, this.silence); return true;
    }
    if (!this.recent.some(p=>p.rms>.0015)) return false;
    this.submit(this.recent.map(p=>p.samples),this.lastRate,0); return true;
  }
  submit(parts,rate,silence) {
    if (!rate || !parts.length) return false;
    const length=parts.reduce((n,a)=>n+a.length,0);
    const raw=new Float32Array(length); let at=0;
    for (const p of parts) {raw.set(p,at);at+=p.length;}
    const trimmed=Math.max(1,raw.length-Math.floor(Math.max(0,silence-.25)*rate));
    const count=Math.floor(trimmed*16000/rate), out=new Float32Array(count);
    for(let i=0;i<count;i++) {
      const p=i*rate/16000, a=Math.floor(p), f=p-a;
      out[i]=raw[a]*(1-f)+(raw[Math.min(a+1,trimmed-1)]||0)*f;
    }
    this.resetSegment(); this.recent=[]; this.recentSeconds=0;
    this.processing=true; this.onStatus("Transcribiendo tu voz…");
    try { this.worker.postMessage({type:"transcribe",id:this.epoch,audio:out},[out.buffer]); }
    catch { this.workerFailed("transcribe"); }
    return true;
  }
  stop() {
    this.epoch++; this.running=false; this.processing=false; this.resetSegment(); this.resetInterrupt();
    this.recent=[]; this.recentSeconds=0; this.lastFrame=0;
    if (this.processor) {this.processor.onaudioprocess=null;this.processor.disconnect();}
    if (this.source) this.source.disconnect();
    if (this.silent) this.silent.disconnect();
    if (this.stream) this.stream.getTracks().forEach(t=>{t.onended=null;t.stop();});
    if (this.ctx && this.ctx.state!=="closed") this.ctx.close().catch(()=>{});
    this.ctx=null; this.stream=null; this.processor=null; this.source=null; this.silent=null;
  }
  cancelLoad() {
    if (this.loading && this.worker) {
      this.worker.terminate(); this.worker=null; this.loading=false; this.ready=false;
    }
  }
};
