# Investigación: Emoji Kitchen y exportación de stickers

## Qué hace realmente Gboard

Google Emoji Kitchen no genera una imagen nueva para cualquier pareja de emojis. Son ilustraciones realizadas por Google y asociadas a combinaciones concretas. El teclado de Android ofrece un catálogo más amplio que el widget de Google Search; tampoco todas las parejas posibles tienen una ilustración oficial. El orden de los emojis puede cambiar qué ilustración se devuelve, aunque el catálogo del proyecto contiene combinaciones canónicas y sus variantes. La lista del repositorio incluye 618 emojis de Kitchen y 144.345 parejas únicas; la herramienta también incluye 1.943 emojis Unicode para búsquedas y composiciones locales.

Fuentes consultadas:

- [Catálogo y backend de xsalazar](https://github.com/xsalazar/emoji-kitchen-backend): metadatos utilizados por el proyecto iOS original.
- [Emoji Kitchen de xsalazar](https://github.com/xsalazar/emoji-kitchen): catálogo web y documentación del funcionamiento.
- [9to5Google: lista completa de Gboard](https://9to5google.com/gboard-android-emoji-kitchen-list/): diferencias entre el teclado Android y Search; combinaciones y alias.
- [How-To Geek: el catálogo de Android frente al widget web](https://www.howtogeek.com/googles-emoji-kitchen-is-not-just-on-your-keyboard-now/): limitaciones del widget y transparencia.
- [Archivo de originales de iebb](https://github.com/iebb/emoji-kitchen-ext): imágenes originales de Google incluidas en esta versión local.
- [Archivo lossless de KnlnKS](https://github.com/KnlnKS/emoji-kitchen/tree/artwork): espejo de respaldo de las ilustraciones originales.

## Decisiones de calidad

1. Se prefieren las ilustraciones originales de Google cuando están incluidas; no se vuelven a dibujar ni se sustituyen por IA.
2. Se conservan el canal alfa y los bordes originales. La exportación usa Canvas con interpolación de alta calidad y no añade fondo blanco salvo que el usuario lo desactive explícitamente.
3. Android usa gráficos de Google/Noto. iOS usa gráficos de Apple de `emoji-datasource-apple`; Apple no publica un Emoji Kitchen propio, así que esta herramienta crea una composición local y la etiqueta como tal.
4. Las fusiones de tres o más emojis encadenan los pares adyacentes en el orden seleccionado. En Android se usa la ilustración original de Google para cada par incluido; si no existe, se compone localmente. iOS usa sprites de Apple en composiciones locales. Nunca se presenta una composición local como una ilustración oficial de Google o de Apple.
5. Se incluyen 4.500 originales seleccionados para los emojis más usados (gato, fuego, cara con corazones, corona, aguacate, rana, fantasma y arcoíris, entre otros). El índice completo permite reconocer las 144.345 parejas. El resto puede importarse desde una carpeta local o descargarse una sola vez con `npm run sync-artwork`.
6. La aplicación no hace solicitudes externas durante su uso. Los datos, fuentes, sprites y originales incluidos se sirven desde el propio ordenador.

## Formatos y plataformas

| Plataforma | Formato estático | Lienzo                           | Límite             | Notas                                                                                                                                                                           |
| ---------- | ---------------- | -------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| WhatsApp   | WebP             | 512 × 512 exactos                | 100 KB por sticker | Packs de 3 a 30; icono de bandeja PNG de 96 × 96, máximo 50 KB. Se recomienda contorno blanco de 8 px.                                                                          |
| iMessage   | PNG              | 300, 408 o 618 px (@3x)          | 500 KB             | El valor predeterminado es 408 px (regular). Los packs distribuidos requieren una app de stickers; un PNG individual se puede guardar en Fotos y añadir como sticker desde iOS. |
| Signal     | PNG o WebP       | 512 × 512                        | 300 KB             | Los archivos se importan por separado; se recomienda un margen de 16 px.                                                                                                        |
| Telegram   | PNG o WebP       | Un lado de 512 px; el otro ≤ 512 | 512 KB             | Se recomienda fondo transparente, contorno blanco y sombra.                                                                                                                     |

Fuentes oficiales:

- [WhatsApp: requisitos de stickers](https://github.com/WhatsApp/stickers/blob/main/Android/README.md).
- [Apple: iMessage apps y stickers](https://developer.apple.com/design/human-interface-guidelines/imessage-apps-and-stickers).
- [Signal: stickers](https://support.signal.org/hc/en-us/articles/360031836512-Stickers).
- [Telegram: importar stickers](https://core.telegram.org/import-stickers).

La herramienta exporta imágenes individuales, no instala packs automáticamente en las aplicaciones de mensajería. Los formatos admitidos son PNG y WebP, ambos con transparencia. El contorno blanco es opcional y se genera localmente.

## Derechos

Las ilustraciones de Emoji Kitchen pertenecen a Google. Los gráficos de Apple pertenecen a Apple y no están licenciados para uso comercial por `emoji-datasource`; esta herramienta está pensada para uso personal. Los emojis de Google/Noto están disponibles bajo las licencias de Noto Emoji. Este proyecto no está afiliado a Google ni Apple.
