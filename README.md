# Locky

Locky es un compañero de conversación en español. La página ofrece voz local, respuestas guiadas y una opción de voz en línea cuando se inicia el servidor local con una clave de la API de OpenAI.

## Conversación local

Abre https://brojasrojas1997-beep.github.io/Locky-app/ y pulsa «Hablar con Locky». Elige «Preparar conversación natural» y, cuando termine la preparación, «Activar micrófono».

Antes de activar el micrófono puedes elegir entre dos voces en español latino y pulsar «Probar voz y respuesta». Si una voz no está disponible, Locky prepara la alternativa. Al cambiar de voz, pulsa «Preparar voz elegida».

La primera preparación descarga Whisper, Qwen y una voz española de Piper. En conjunto pueden superar 600 MB. El navegador conserva los modelos en su almacenamiento cuando está disponible. El procesamiento de la conversación se realiza en el dispositivo. La velocidad depende del equipo.

Las respuestas habituales se adaptan al tema con frases breves. Para otros mensajes, el modelo local intenta responder usando el historial. Las respuestas que no superan una comprobación básica de relevancia se sustituyen por una pregunta de seguimiento. La voz local sigue siendo sintética y puede diferir de una conversación en tiempo real.

El modo ligero usa reconocimiento local, respuestas guiadas y una voz española instalada en el navegador cuando esté disponible. La pantalla muestra la señal del micrófono, la transcripción y la respuesta. Puedes interrumpir a Locky o detener la conversación.

## Voz en línea opcional

Para usar la conversación de voz en tiempo real de OpenAI, necesitas una clave de la API con acceso al modelo Realtime. La API puede generar cargos independientes de cualquier suscripción de ChatGPT. Al elegir esta opción y confirmar, el audio se envía a OpenAI.

Con Node.js 22 o posterior, configura `OPENAI_API_KEY` en el entorno de la terminal y ejecuta `node serve.js` desde esta carpeta. Abre http://127.0.0.1:4173/ y elige «Hablar con Locky» y «Voz en línea». La clave se utiliza solo en el servidor local. Puedes elegir otro modelo con la variable `LOCKY_REALTIME_MODEL`.

En Windows, «Abrir Locky.cmd» inicia el servidor local si Node.js está instalado. Sin Node.js abre la versión local de voz sin conexión a la API de OpenAI.

## Desarrollo

- `app.js` coordina la conversación y la interfaz.
- `conversation.js` adapta respuestas breves al tema y comprueba la relevancia de respuestas del modelo local.
- `voice-local.js` captura y segmenta el audio.
- `asr-worker.js`, `language-worker.js` y `speech-worker.js` ejecutan los modelos locales.
- `local-ai.js` organiza la generación de respuestas y la reproducción de voz.
- `realtime.js` y `serve.js` implementan la opción de voz en línea.
- `locky.frag`, `webgl.js` y `render.js` generan el personaje y su imagen de respaldo.

Ejecuta `node build.js` para regenerar las páginas. Las pruebas simuladas se ejecutan con `node --test *.test.js`. Para regenerar la imagen de respaldo, ejecuta primero `node render.js`.

Locky ofrece acompañamiento conversacional y no sustituye la atención de profesionales de salud mental. Las respuestas de los modelos pueden contener errores.
La detección automática de situaciones de crisis es limitada y requiere evaluación profesional antes de ofrecer la aplicación a personas que necesiten apoyo clínico.
