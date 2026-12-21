// Optional WebRTC conversation. It starts only after the user accepts the disclosure.
class LockyRealtime {
  constructor(options) { Object.assign(this,options); this.epoch=0; }
  async start() {
    const epoch=++this.epoch;
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) throw Error("audio");
      this.pc=new RTCPeerConnection();
      this.audio=new Audio(); this.audio.autoplay=true;
      this.pc.ontrack=event=>{
        if (epoch!==this.epoch) return;
        this.audio.srcObject=event.streams[0] || new MediaStream([event.track]);
        this.audio.play().catch(()=>this.onBlocked());
      };
      this.pc.onconnectionstatechange=()=>{
        if (epoch===this.epoch && this.pc?.connectionState==="failed") this.fail("Se perdió la conexión de voz.");
      };
      this.channel=this.pc.createDataChannel("oai-events");
      this.channel.onmessage=event=>{try {this.event(JSON.parse(event.data));} catch {}};
      this.channel.onopen=()=>{
        if (epoch!==this.epoch) return;
        this.send({type:"response.create",response:{instructions:"Saluda brevemente en español como Locky y pregunta cómo se siente hoy."}});
        this.onState("thinking");
      };
      const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
      if (epoch!==this.epoch) {stream.getTracks().forEach(t=>t.stop());return false;}
      this.stream=stream; this.pc.addTrack(stream.getAudioTracks()[0],stream);
      const offer=await this.pc.createOffer(); await this.pc.setLocalDescription(offer);
      const response=await fetch("/realtime",{method:"POST",headers:{"Content-Type":"application/sdp"},body:offer.sdp});
      if (!response.ok) throw Error(await response.text());
      const answer=await response.text();
      if (epoch!==this.epoch) return false;
      await this.pc.setRemoteDescription({type:"answer",sdp:answer});
      return true;
    } catch (error) {
      if (epoch===this.epoch) this.fail(error?.name==="NotAllowedError" ? "El navegador no permitió el micrófono." : "No se pudo conectar la voz en línea.");
      return false;
    }
  }
  send(event) { if (this.channel?.readyState==="open") this.channel.send(JSON.stringify(event)); }
  event(e) {
    if (e.type==="session.created") this.onState("listening");
    if (e.type==="input_audio_buffer.speech_started") this.onState("listening");
    if (e.type==="input_audio_buffer.speech_stopped" || e.type==="response.created") this.onState("thinking");
    if (e.type==="conversation.item.input_audio_transcription.completed") this.onHeard(e.transcript || "");
    if (e.type==="response.output_audio_transcript.delta" || e.type==="response.audio_transcript.delta") {
      this.onState("speaking"); this.onDelta(e.delta || "",e.response_id);
    }
    if (e.type==="output_audio_buffer.started") this.onState("speaking");
    if (e.type==="output_audio_buffer.stopped" || e.type==="output_audio_buffer.cleared") this.onState("listening");
    if (e.type==="error" && e.error?.code==="response_cancel_not_active") return;
    if (e.type==="error" || (e.type==="response.done" && e.response?.status==="failed"))
      this.fail("La sesión de voz en línea informó un error.");
  }
  interrupt() {
    this.send({type:"response.cancel"});
    this.send({type:"output_audio_buffer.clear"});
    this.onState("listening");
  }
  resume() { return this.audio?.play(); }
  fail(message) { this.stop(); this.onError(message); }
  stop() {
    this.epoch++;
    if (this.channel) {this.channel.onmessage=null;this.channel.onopen=null;this.channel.close();}
    if (this.pc) {this.pc.ontrack=null;this.pc.onconnectionstatechange=null;this.pc.close();}
    this.stream?.getTracks().forEach(t=>t.stop());
    if (this.audio) {this.audio.pause();this.audio.srcObject=null;}
    this.channel=null;this.pc=null;this.stream=null;this.audio=null;
  }
}
window.LockyRealtime=LockyRealtime;
