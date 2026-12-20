# Locky 3D

Compañero golden animado con conversación guiada por voz.

## Conversar

Abre https://brojasrojas1997-beep.github.io/Locky-app/. Pulsa «Hablar con Locky», «Descargar y preparar voz» y después «Activar micrófono». Permite el micrófono cuando se solicite.

El medidor muestra la señal recibida. Cuando Locky transcriba una frase, aparecerá «Te oí decir». Puedes pulsar «Enviar frase ahora» si no detecta el final de la frase. La respuesta se muestra en pantalla y se puede repetir con «Oír respuesta».

El primer uso descarga Whisper Tiny y Transformers.js desde Hugging Face y jsDelivr. Puede tardar varios minutos y ocupar decenas de MB. La transcripción se realiza en el dispositivo. El audio permanece en memoria y no se guarda. La voz de salida depende del navegador.

Si el navegador integrado no ofrece acceso al micrófono, abre la web en Chrome o Edge. También hay una alternativa de texto.

Las respuestas son guiadas mediante reglas locales. Locky no sustituye a un profesional de salud mental.

## Desarrollo

- app.js contiene la conversación guiada.
- voice-local.js captura y segmenta el audio.
- asr-worker.js transcribe con Whisper en un worker.
- locky.frag y webgl.js dibujan el personaje.
- render.js genera la imagen de respaldo.
- build.js regenera index.html y voice.html.

Ejecuta node build.js después de editar los archivos. Las pruebas simuladas se ejecutan con node --test voice.test.js app.test.js. Para servir la página localmente usa node serve.js.
