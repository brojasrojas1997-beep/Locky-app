const fs = require("node:fs");
const path = require("node:path");
const read = name => fs.readFileSync(path.join(__dirname, name), "utf8");
const still = fs.existsSync(path.join(__dirname, "locky-3d.png"))
  ? '<img class="locky-still" alt="Locky, cachorro golden en 3D" src="data:image/png;base64,' + fs.readFileSync(path.join(__dirname, "locky-3d.png")).toString("base64") + '">'
  : '';
const html = [
  '<!doctype html><html lang="es"><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1">',
  '<meta name="theme-color" content="#192720"><title>Locky · Voz</title>',
  '<style>' + read("styles.css") + '</style></head><body>',
  '<main class="room"><div id="stage" class="stage">' + read("locky.svg") + still + '</div>',
  '<div class="controls"><button id="toggle" aria-pressed="false" aria-describedby="notice">',
  '<span aria-hidden="true">🎙</span> <span id="toggle-label">Hablar con Locky</span></button>',
  '<button id="end-chat" class="end-chat" hidden>Terminar conversación</button>',
  '<p id="status" role="status">Toca para conversar</p>',
  '<p id="notice">Reconocimiento de voz en tu dispositivo.</p>',
  '<section id="voice-panel" hidden aria-label="Preparar voz en el dispositivo">',
  '<p>La voz se transcribe en tu dispositivo. La primera vez se descarga un modelo gratuito de Hugging Face y componentes de jsDelivr. Puede ocupar decenas de MB y tardar unos minutos.</p>',
  '<button id="voice-action">Descargar y preparar voz</button></section>',
  '<section id="voice-meter" hidden aria-label="Estado del micrófono">',
  '<label for="mic-level">Señal del micrófono</label>',
  '<meter id="mic-level" min="0" max="100" value="0">0</meter>',
  '<p id="mic-state" role="status">Conectando el micrófono…</p>',
  '<button id="send-phrase" class="end-chat">Enviar frase ahora</button></section>',
  '<p id="heard" hidden></p>',
  '<p id="local-help" hidden>Para conversar, abre <a href="http://127.0.0.1:4173/">Locky en localhost</a> con el servidor local iniciado.</p>',
  '<p id="caption" class="sr" aria-live="polite"></p>',
  '<button id="replay" class="end-chat" hidden>Oír respuesta</button>',
  '<details id="fallback" hidden><summary>Responder por texto</summary>',
  '<form id="text-form"><label class="sr" for="text-input">Tu respuesta</label>',
  '<input id="text-input" required maxlength="1200"><button>Enviar</button></form></details>',
  '</div></main><script>window.LOCKY_FRAGMENT = ' + JSON.stringify(read("locky.frag")) + ';</script>',
  '<script>' + read("webgl.js") + '</script>',
  '<script>window.LOCKY_ASR_WORKER = ' + JSON.stringify(read("asr-worker.js")) + ';</script>',
  '<script>' + read("voice-local.js") + '</script>',
  '<script>' + read("app.js") + '</script></body></html>'
].join("\n");
for (const name of ["index.html", "voice.html"]) fs.writeFileSync(path.join(__dirname, name), html);
