// Runs transcription on the device. Audio is passed only to this worker.
let transcriber = null;
self.onmessage = async ({data}) => {
  try {
    if (data.type === "load") {
      self.postMessage({type:"loading"});
      const {pipeline, env} = await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1");
      env.allowLocalModels = false;
      env.backends.onnx.wasm.numThreads = 1;
      transcriber = await pipeline("automatic-speech-recognition", "Xenova/whisper-tiny", {
        dtype:"q8", device:"wasm",
        progress_callback: p => {
          if (p.status === "progress" && Number.isFinite(p.progress))
            self.postMessage({type:"progress", file:p.file, progress:p.progress});
        }
      });
      self.postMessage({type:"ready"});
    } else if (data.type === "transcribe" && transcriber) {
      const result = await transcriber(data.audio, {language:"spanish", task:"transcribe"});
      self.postMessage({type:"text", id:data.id, text:result.text || ""});
    }
  } catch (error) {
    self.postMessage({type:"error", id:data.id, phase:data.type, message:String(error?.message || error)});
  }
};
