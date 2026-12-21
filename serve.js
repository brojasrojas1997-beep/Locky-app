// Local server for Locky. The optional live mode uses an OpenAI API key from the environment.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const instructions = "Eres Locky, un compañero de conversación de apoyo en español. Habla con calidez y naturalidad, con frases breves y variadas. Escucha el contexto y responde a lo que la persona acaba de decir. Haz como máximo una pregunta sencilla por turno. No te presentes como humano ni como terapeuta. No diagnostiques ni indiques tratamientos o medicamentos. Si hay peligro inmediato, anima a contactar emergencias y a una persona de confianza. Respeta que la persona pueda querer una pausa.";
function createServer({key=process.env.OPENAI_API_KEY, fetcher=globalThis.fetch}={}) {
  return http.createServer(async (req,res)=>{
    const reply=(status,type,body)=>{res.writeHead(status,{"Content-Type":type,"Cache-Control":"no-store"});res.end(body);};
    const pathname=new URL(req.url,"http://127.0.0.1").pathname;
    if (req.method==="GET" && pathname==="/voice-config")
      return reply(200,"application/json",JSON.stringify({realtime:!!key}));
    if (req.method==="POST" && pathname==="/realtime") {
      const origin=req.headers.origin;
      if (!key || !origin || !/^http:\/\/(127\.0\.0\.1|localhost):4173$/.test(origin))
        return reply(403,"text/plain","La voz en línea no está disponible.");
      if (!req.headers["content-type"]?.startsWith("application/sdp"))
        return reply(400,"text/plain","Formato de conexión incorrecto.");
      try {
        let body="";
        for await (const chunk of req) {
          body+=chunk;
          if (body.length>65536) return reply(413,"text/plain","Solicitud demasiado grande.");
        }
        if (!body.startsWith("v=0")) return reply(400,"text/plain","Conexión no válida.");
        const form=new FormData();
        form.set("sdp",body);
        form.set("session",JSON.stringify({type:"realtime",model:process.env.LOCKY_REALTIME_MODEL || "gpt-realtime",
          instructions,output_modalities:["audio"],audio:{
            input:{transcription:{model:"gpt-4o-mini-transcribe",language:"es"},
              turn_detection:{type:"semantic_vad",create_response:true,interrupt_response:true}},
            output:{voice:"marin"}}}));
        const upstream=await fetcher("https://api.openai.com/v1/realtime/calls",{
          method:"POST",headers:{Authorization:"Bearer "+key},body:form,signal:AbortSignal.timeout(45000)});
        if (!upstream.ok) return reply(502,"text/plain","OpenAI no pudo iniciar la sesión. Revisa la clave y la disponibilidad de la API.");
        return reply(200,"application/sdp",await upstream.text());
      } catch { return reply(502,"text/plain","No se pudo conectar con OpenAI."); }
    }
    if (req.method==="GET" && ["/","/index.html","/voice.html"].includes(pathname)) {
      const file=pathname==="/voice.html" ? "voice.html" : "index.html";
      res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-cache"});
      fs.createReadStream(path.join(__dirname,file)).pipe(res); return;
    }
    reply(404,"text/plain","Página no encontrada.");
  });
}
module.exports={createServer};
if (require.main===module) {
  const url="http://127.0.0.1:4173/";
  createServer().listen(4173,"127.0.0.1",()=>{
    console.log("Locky: "+url);
    if (process.argv.includes("--open") && process.platform==="win32") {
      require("node:child_process").execFile("rundll32.exe",["url.dll,FileProtocolHandler",url]);
    }
  });
}
