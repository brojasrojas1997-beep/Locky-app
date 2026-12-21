// The language model runs on the device. Nothing in the conversation is uploaded.
let generator = null, api = null, stop = null, running = false, pending = null, current = null;
const progressFiles = new Map();
const send = data => self.postMessage(data);
async function load() {
  if (generator) { send({type:"ready"}); return; }
  api = await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1");
  api.env.allowLocalModels = false;
  api.env.backends.onnx.wasm.numThreads = 1;
  generator = await api.pipeline("text-generation", "onnx-community/Qwen2.5-0.5B-Instruct", {
    dtype:"q8", device:"wasm", progress_callback: p => {
      if (p.status !== "progress" || !p.total) return;
      progressFiles.set(p.file, {loaded:p.loaded || 0, total:p.total});
      const files = [...progressFiles.values()];
      const total = files.reduce((n,f)=>n+f.total,0);
      send({type:"progress", progress:total ? Math.round(100*files.reduce((n,f)=>n+f.loaded,0)/total) : 0});
    }
  });
  send({type:"ready"});
}
async function generate(job) {
  running = true; current = job.id;
  stop = new api.InterruptableStoppingCriteria();
  try {
    const streamer = new api.TextStreamer(generator.tokenizer, {
      skip_prompt:true, skip_special_tokens:true,
      callback_function: text => send({type:"delta", id:job.id, text})
    });
    await generator(job.messages, {streamer, stopping_criteria:stop, max_new_tokens:64,
      do_sample:true, temperature:.35, top_p:.85, repetition_penalty:1.08});
    send({type:"done", id:job.id});
  } catch (error) {
    send({type:"generation-error", id:job.id, message:String(error?.message || error)});
  } finally {
    running = false; current = null; stop = null;
    if (pending) { const next = pending; pending = null; generate(next); }
  }
}
self.onmessage = async ({data}) => {
  if (data.type === "load") {
    try { await load(); } catch (error) { send({type:"load-error", message:String(error?.message || error)}); }
  } else if (data.type === "generate" && generator) {
    if (running) { pending = data; stop?.interrupt(); } else generate(data);
  } else if (data.type === "cancel") {
    pending = null;
    if (current === data.id) stop?.interrupt();
  }
};
