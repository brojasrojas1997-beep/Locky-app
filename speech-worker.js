// Piper synthesizes Spanish speech locally. Audio and conversation text stay on the device.
let session = null;
self.onmessage = async ({data}) => {
  try {
    if (data.type === "load") {
      const {predict} = await import("https://esm.sh/@mintplex-labs/piper-tts-web@1.0.3?deps=onnxruntime-web@1.18.0");
      session = {predict:text=>predict({text,voiceId:"es_MX-ald-medium"},p => {
        if (p.total) self.postMessage({type:"progress", progress:Math.round(100*p.loaded/p.total)});
      })};
      // Warm up the phonemizer as well as the voice model before the first turn.
      const greeting = await session.predict("Hola, soy Locky. ¿Cómo te sientes hoy?");
      self.postMessage({type:"ready", greeting});
    } else if (data.type === "speak" && session) {
      const audio = await session.predict(data.text);
      self.postMessage({type:"audio", id:data.id, audio});
    }
  } catch (error) {
    self.postMessage({type:data.type === "load" ? "load-error" : "speech-error", id:data.id,
      message:String(error?.message || error)});
  }
};
