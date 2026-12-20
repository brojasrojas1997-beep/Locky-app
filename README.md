# Locky 3D local

Locky es un cachorro golden procedural con collar azul, ojos verdes y animación de escucha y habla. Todo el dibujo se genera localmente sin créditos ni servicios de imágenes.

## Abrir

Abre `index.html`. La página incluye el modelo WebGL, la imagen de respaldo y los controles de voz.

Para usar el micrófono desde un origen local, con Node instalado ejecuta `node serve.js` desde esta carpeta y abre `http://127.0.0.1:4173`. Pulsa «Hablar con Locky» y permite el micrófono.

La voz depende del navegador. Algunos proveedores de reconocimiento pueden procesar el audio remotamente. Las respuestas son guiadas mediante reglas locales, sin modelo de IA conectado. Locky no sustituye a un profesional de salud mental.

## Archivos de diseño

- `locky.frag` y `webgl.js` dibujan y animan el personaje en 3D.
- `render.js` genera `locky-3d.png` sin dependencias externas.
- `locky.svg` es el respaldo vectorial.
- `app.js` contiene la conversación guiada y `styles.css` el aspecto de la pantalla.

Después de editar el diseño, ejecuta `node render.js` y `node build.js` para regenerar las páginas autónomas `index.html` y `voice.html`.

La versión publicada también puede abrirse en https://brojasrojas1997-beep.github.io/Locky-app/.
