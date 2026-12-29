# Emoji Kitchen web prototype (versión anterior de pares)

> Esta es la versión anterior del visor de pares. Para la herramienta completa con hasta 8 emojis, estilos Android/iOS locales, búsqueda por categorías, guardado en carpeta y exportación de stickers, usa [Emoji Kitchen Studio](../Docs/WEB_LOCAL.md) o el [ZIP descargable](../releases/README.md).

A standalone, dependency-free HTML alternative for trying and using Emoji Kitchen without opening Xcode or the iOS/macOS app. It uses the real oriented metadata from `Gboard/EmojiData`; it is not a 12-emoji or 14-example demo. Its remote PNG images still require network access; the complete studio bundles local artwork instead.

## From the ZIP

Extract the ZIP and open `WebPreview/index.html` in a modern browser. The runtime files are self-contained; the original `Gboard` metadata is only needed if you want to regenerate `data.js` from source.

## Run

From the repository root:

```bash
python3 -m http.server 8000 --bind 0.0.0.0 --directory WebPreview
```

Open the preview URL supplied by the environment. You can also open `WebPreview/index.html` directly in a browser; the catalog is a local JavaScript file, so no backend is required. Serving over HTTP is recommended for clipboard and persistence behavior. Remote PNG images still require network access.

## Full catalog

- **618 base emojis** from `Gboard/EmojiList.swift` and the metadata files.
- **144,345 unique oriented combinations** from the latest entries in `Gboard/EmojiData`.
- `data.js` is a compact generated representation (about 6.7 MB), not the 124 MB raw JSON directory. Each row stores the left/right codepoints and the original image URL components.
- The left/right orientation is preserved, including pairs stored in the other operand's resource. For example, `🌮 + 😀` and `☕ + 🀄` resolve to their real images.
- Cards are rendered in batches of 48. Search and selection use indexes; the browser does not create 144,345 cards at once.

## Edit and select

- Both operands are editable text inputs. Type or paste an emoji directly, or use **Elegir** to open the searchable 618-emoji picker.
- The picker can edit either the left or right operand. The **Básicos** page also has a left/right target switch for table selection.
- If the exact pair exists, it is selected immediately. If it does not, table/picker selection chooses a real compatible pair and explains that the other operand was adjusted.
- A manually entered pair with no real combination shows **Par no disponible**. It never invents a merged image; **Copiar ecuación** remains available for the text equation.
- Search covers emoji text, codepoints, categories, keywords, and pair searches such as `😀 + ☕`.
- Recents and favorites persist in `localStorage` under `ek_web_recents_v1` and `ek_web_favorites_v1`. The theme uses `ek_web_theme_v1`.
- Copy uses the image clipboard when available, then the image URL or equation text. **Abrir PNG** opens the original remote image directly.
- Image errors show the explicit ✦ fallback. The prototype does not claim that a remote image was downloaded when it was unavailable.

## Regenerate the catalog

After changing the source metadata, run:

```bash
python3 WebPreview/generate_data.py
```

The generator requires only Python's standard library. It verifies URL compression and rejects conflicting duplicate pairs before writing `data.js`.

## Checks

```bash
python3 Tests/test_emoji_data.py
python3 Tests/test_web_preview.py
node --check WebPreview/app.js
node --check WebPreview/data.js
```

The Python tests validate source orientation, deduplication, URL reconstruction, full-catalog coverage, and the editable HTML contract. Browser interaction checks additionally cover manual editing, both picker sides, search, pagination, randomization, recents/favorites, persistence, clipboard fallbacks, and all 618 base-table selections. A real browser/device and the remote image service still need a manual network check.

## Files

- `index.html` — editable equation, full-catalog pages, controls, and emoji picker dialog.
- `styles.css` — responsive Liquid Glass-inspired presentation and dialog/batch styles.
- `data.js` — generated full compact catalog; do not edit manually.
- `generate_data.py` — reproducible generator from the repository metadata.
- `app.js` — editable operands, indexes, selection, search, batches, persistence, and fallbacks.
