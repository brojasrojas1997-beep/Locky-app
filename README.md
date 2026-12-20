# Locky

Pantalla de conversación por voz con un cachorro golden animado.

## Usar

Abre la página publicada mediante HTTPS y pulsa «Hablar con Locky». Permite el micrófono cuando el navegador lo solicite. Locky pregunta en voz alta y escucha después de hablar. Puedes decir «repite» o «para».

El reconocimiento y la síntesis dependen del navegador. Algunos proveedores procesan el audio de forma remota. La página no guarda la conversación. Si la voz no está disponible, se ofrece una alternativa de texto.

Las respuestas son guiadas mediante reglas locales. No hay un modelo de IA conectado. Locky no diagnostica ni presta atención de emergencia y puede omitir señales de crisis.

## Editar

Edita `app.js`, `styles.css` o `locky.svg` y ejecuta `node build.js` para regenerar `index.html` y `voice.html`. Cada página contiene los recursos necesarios.

