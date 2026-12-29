# Emoji Kitchen Studio — web local

Esta es la versión web completa recuperada del proyecto anterior. Funciona en el ordenador, sin la aplicación iOS/macOS, sin cuenta y sin subir creaciones a la nube.

## Usar el ZIP descargable

1. Descomprime `emoji-kitchen-web.zip` en una carpeta.
2. En esa carpeta ejecuta:

   ```bash
   python3 serve.py
   ```

3. Abre la dirección que muestra el terminal (normalmente `http://127.0.0.1:8000/`).

También puedes servir la carpeta con cualquier servidor local, por ejemplo:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

El ZIP contiene el build, el catálogo, las fuentes, los sprites y las ilustraciones. No necesita Node.js ni Internet para crear, buscar o exportar. `serve.py` usa solamente la biblioteca estándar de Python. Para desarrollo desde el repositorio, usa `npm ci` y `npm run local`.

## Qué incluye

- **1.943 emojis** en la biblioteca, con nombres, descripciones y palabras clave en español e inglés.
- **618 bases de Gboard** y el índice de **144.345 pares orientados**.
- **4.500 ilustraciones originales de pares** incluidas en `art/`; no hace falta descargarlas al usar la aplicación.
- Sprites Android/Google y iOS/Apple incluidos en `sprites/`; las 618 bases de Gboard tienen gráficos locales de cuadrícula en ambos estilos.
- Combinaciones de **2 a 8 emojis**, con operandos editables, selección por categoría, búsqueda sin acentos, aleatorizado, favoritos y recientes locales.
- Exportación PNG o WebP con canal alfa, contorno blanco opcional y guardado en Descargas o en una carpeta elegida.

### Cómo se combinan más de dos emojis

Gboard no publica una ilustración oficial para cualquier combinación arbitraria de tres o más emojis. Para evitar inventar resultados, la herramienta **encadena los pares adyacentes** en el orden elegido. En Android usa la ilustración real de Gboard para cada enlace cuando está incluida; si no está, compone ese enlace localmente con los sprites. En iOS compone localmente con los sprites de Apple. La etiqueta **Cadena de fusiones** indica que se trata de una composición local, no de una fusión oficial de Gboard.

### Búsqueda y estilos

La búsqueda admite nombres, descripciones, categorías y palabras clave; por ejemplo, `gato`, `corazon`, `fire`, `animales`, `comida`, `viajes` o `banderas`. Android utiliza los gráficos de Google/Noto incluidos. iOS utiliza gráficos de Apple incluidos y composiciones locales; Apple no ofrece un Emoji Kitchen oficial equivalente.

## Exportar para cada aplicación

| Plataforma | Formato y lienzo | Límite | Notas |
| --- | --- | --- | --- |
| WhatsApp | WebP, 512 × 512 | 100 KB | Fondo transparente y contorno opcional. |
| iMessage | PNG, 300, 408 o 618 px | 500 KB | El valor predeterminado es 408 px. Un PNG individual no instala automáticamente un pack de iMessage. |
| Signal | PNG o WebP, 512 × 512 | 300 KB | El perfil predeterminado usa WebP. |
| Telegram | PNG o WebP, 512 × 512 | 512 KB | El perfil predeterminado usa PNG. |

Los botones de exportación se desactivan si eliges un formato o tamaño incompatible con el perfil. **Descargar sticker** siempre descarga; **Guardar en carpeta** escribe en la carpeta seleccionada en Chrome o Edge. Si el navegador no permite selector de carpetas, se utiliza la descarga habitual. Los favoritos se guardan en el navegador; no se envían a ningún servidor.

## Límites y actualización opcional

El archivo recuperado incluye 4.500 originales locales, no las 144.345 ilustraciones posibles. Los pares que no tienen imagen incluida se representan con una composición local y se identifican como tales. Puedes importar originales desde **Ajustes → Importar originales** usando nombres como `u1f431_u1f525.png`.

`npm run sync-artwork` es una actualización explícita y opcional que descarga el catálogo completo (varios GB y muchas solicitudes). No es necesario para usar el ZIP y no se ejecuta automáticamente. Algunos componentes Unicode que no tienen un sprite incluido pueden usar la fuente de emoji del sistema como respaldo; esto no requiere red.

## Código y verificación

El código fuente completo está en la raíz del repositorio:

```bash
npm ci
npm test
npm run build
npm run local
```

Con el servidor de desarrollo en `:5173`, la prueba de navegador es:

```bash
node scripts/check_ui.mjs
```

La prueba cubre catálogo, estilos, cadena de pares, búsqueda por categorías, los cuatro perfiles de exportación, transparencia, favoritos, carpeta local, separación entre descarga y carpeta, ausencia de peticiones externas y diseño móvil. Las pruebas anteriores de metadatos también se conservan:

```bash
python3 Tests/test_emoji_data.py
python3 Tests/test_web_preview.py
```

Consulta [INVESTIGACION.md](INVESTIGACION.md) para fuentes, derechos y decisiones de composición.
