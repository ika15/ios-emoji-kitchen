# Recuperación de la versión web anterior

## Procedencia

La versión se recuperó del commit aportado `1af316788bfec420726fb0d2863322ccf7006447` (`Add files via upload`), en los archivos `releases/NombreArchivo.z01`–`z06` y `releases/NombreArchivo.zip`.

Los siete volúmenes se descargaron mediante la API de GitHub y se comprobaron por tamaño y SHA de blob de Git. La concatenación conservaba metadatos de ZIP multi-disco; la extracción se realizó usando el disco y offset de cada entrada del directorio central, no con una extracción automática insegura. Se validaron las rutas, tamaños y CRC de **7.137 archivos**; no se encontraron rutas absolutas ni `..`.

## Comparación con la versión actual

| Versión | Contenido |
| --- | --- |
| Visor actual antes de la recuperación | 618 bases, 144.345 pares orientados, operandos editables, búsqueda y favoritos; imágenes remotas y sin exportación de stickers. |
| Estudio recuperado | 1.943 emojis, categorías y descripciones, Android/iOS locales, 2–8 emojis encadenando pares, 4.500 originales locales, PNG/WebP transparente, carpeta local y perfiles para cuatro aplicaciones. |
| Aplicación nativa | Se conservan los targets y archivos Swift de la rama; la recuperación no sustituye su implementación. |

## Verificación

- Extracción y CRC de los archivos recuperados: correctos.
- Catálogo: 1.943 emojis, 618 bases de Gboard, 144.345 pares y 4.500 archivos de arte coincidentes con su índice.
- Sprites: las 618 bases de Gboard tienen cuadrículas locales Android e iOS, incluidos los alias de `©` y `®`.
- `npm test`, `npm run build` y la suite de navegador en desarrollo y producción: correctos.
- La suite de navegador comprueba cadena de pares, búsquedas, los cuatro formatos de plataforma, alfa, límites, favoritos, carpeta/descarga y ausencia de peticiones externas.

No hay Xcode ni una validación en dispositivo en este entorno; la aplicación nativa no se recompila aquí. Los recursos de Apple y Google se mantienen con sus avisos de derechos en `Docs/INVESTIGACION.md`.
