# Descargas de Emoji Kitchen

## Emoji Kitchen Studio — web local

[Descargar `emoji-kitchen-web.zip`](https://github.com/ika15/ios-emoji-kitchen/releases/download/web-studio-v1/emoji-kitchen-web.zip)

El ZIP contiene el estudio web completo y sus recursos locales. Descomprímelo y ejecuta `python3 serve.py`; después abre la dirección local que muestra el terminal. No necesita la aplicación iOS/macOS ni Internet durante el uso. Consulta [la guía completa](../Docs/WEB_LOCAL.md).

El ZIP se genera con `npm run build && npm run package:web` y se publica como asset de la release `web-studio-v1` para no duplicar sus aproximadamente 80 MB en cada commit del branch. El código fuente y los assets necesarios para regenerarlo están versionados en este repositorio.

El antiguo `WebPreview` de pares se conserva como referencia, pero no es la versión completa.
