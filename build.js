const fs = require("node:fs");
const path = require("node:path");
const read = name => fs.readFileSync(path.join(__dirname, name), "utf8");
const html = [
  '<!doctype html><html lang="es"><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1">',
  '<meta name="theme-color" content="#192720"><title>Locky · Voz</title>',
  '<style>' + read("styles.css") + '</style></head><body>',
  '<main class="room"><div id="stage" class="stage">' + read("locky.svg") + '</div>',
  '<div class="controls"><button id="toggle" aria-pressed="false" aria-describedby="notice">',
  '<span aria-hidden="true">🎙</span> <span id="toggle-label">Hablar con Locky</span></button>',
  '<p id="status" role="status">Toca para conversar</p>',
  '<p id="notice">El navegador puede enviar tu voz a su proveedor para reconocerla.</p>',
  '<p id="caption" class="sr" aria-live="polite"></p>',
  '<details id="fallback" hidden><summary>Responder por texto</summary>',
  '<form id="text-form"><label class="sr" for="text-input">Tu respuesta</label>',
  '<input id="text-input" required maxlength="1200"><button>Enviar</button></form></details>',
  '</div></main><script>' + read("app.js") + '</script></body></html>'
].join("\n");
for (const name of ["index.html", "voice.html"]) fs.writeFileSync(path.join(__dirname, name), html);

