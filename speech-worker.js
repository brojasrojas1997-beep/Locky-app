// Piper synthesizes Spanish speech locally. Audio and conversation text stay on the device.
let session = null;
self.onmessage = async ({data}) => {
  try {
    if (data.type === "load") {
      const {predict} = await import("https://esm.sh/@mintplex-labs/piper-tts-web@1.0.3?deps=onnxruntime-web@1.18.0");
      const progress=p=>{if(p.total) self.postMessage({type:"progress",progress:Math.round(100*p.loaded/p.total)});};
      let voiceId=data.voiceId==="es_MX-ald-medium" ? data.voiceId : "es_MX-claude-high";
      const greetingText="Hola, soy Locky. ¿Cómo te sientes hoy?";
      let greeting;
      try {greeting=await predict({text:greetingText,voiceId},progress);}
      catch (error) {
        if (voiceId==="es_MX-ald-medium") throw error;
        voiceId="es_MX-ald-medium";greeting=await predict({text:greetingText,voiceId},progress);
      }
      session = {predict:text=>predict({text,voiceId},progress)};
      self.postMessage({type:"ready", greeting, voiceId});
    } else if (data.type === "speak" && session) {
      const audio = await session.predict(data.text);
      self.postMessage({type:"audio", id:data.id, audio});
    }
  } catch (error) {
    self.postMessage({type:data.type === "load" ? "load-error" : "speech-error", id:data.id,
      message:String(error?.message || error)});
  }
};
