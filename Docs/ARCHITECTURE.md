# Architecture and maintenance

This document describes how the two targets in **Emoji Kitchen** share data and how to change the project without breaking the app or the custom keyboard.

## 1. Targets and entry points

| Target | Product | UI framework | Entry point |
| --- | --- | --- | --- |
| `Emoji Kitchen` | Universal standalone iOS/macOS app | SwiftUI | `Emoji Kitchen/emoji_kitchenApp.swift` → `ContentView` |
| `Gboard` | iOS custom keyboard extension | UIKit + `ISEmojiView` | `Gboard/KeyboardViewController.swift` |

The targets share the emoji data access code, but they do **not** share UI state. The app uses `EmojiRepositoryViewModel`; the keyboard keeps its own `selectedEmojis` array in `KeyboardViewController`.

The keyboard uses the [`ISEmojiView`](https://github.com/isaced/ISEmojiView) Swift package. The app uses `AsyncImage` for remote combination images.

## 2. Project layout

| Path | Purpose |
| --- | --- |
| `Emoji Kitchen/ContentView.swift` | Universal SwiftUI header, search bar, three pages, grids, and reusable UI components. |
| `Emoji Kitchen/GlassStyles.swift` | Adaptive iOS/macOS colors and Liquid Glass with Material fallback. |
| `Emoji Kitchen/EmojiRepoViewModel.swift` | App state, oriented selection, search, recents, favorites, clearing, and UIKit/AppKit clipboard actions. |
| `src/`, `public/`, `scripts/` | Recovered local React/Vite studio, bundled Android/iOS artwork, catalog, rendering, export and packaging tools. |
| `WebPreview/` | Legacy standalone pair viewer; use the local studio for multi-emoji creation and sticker export. |
| `Gboard/EmojiKitchen.swift` | Shared codepoint conversion and lookup of combination metadata and image URLs. |
| `Gboard/EmojiList.swift` | Generated lists of base emojis grouped by category. Do not edit by hand. |
| `Gboard/KeyboardViewController.swift` | Keyboard UI and equation flow. |
| `Gboard/EmojiData/*.json` | Generated per-left-emoji metadata and combination URLs. |
| `Gboard/emoji_metadata.json.zip` | Source metadata archive used by the Python generation scripts. |
| `Gboard/generate_emojis.py` | Generates `EmojiList.swift` from the metadata archive. |
| `Gboard/split_metadata.py` | Generates the individual JSON files in `EmojiData/`. |

## 3. Combination data flow

The main lookup path is:

```text
Base emoji
  → EmojiKitchen.toCodepoint(emoji:)
  → Gboard/EmojiData/<operand-codepoint>.json
  → combinations[<other-operand-codepoint>]
  → entry with isLatest == true
  → leftEmojiCodepoint + rightEmojiCodepoint (actual orientation)
  → gStaticUrl
  → AsyncImage (app) or URLSession/Data(contentsOf:) (keyboard)
```

`EmojiData` contains:

- `category` and optional `keywords`, used for grouping and app search.
- `combinations`, a dictionary keyed by the **other** emoji codepoint; the entry's orientation fields determine which operand is left and which is right.
- One or more `EmojiCombination` entries per other operand, each with `gStaticUrl`, `isLatest`, and the actual left/right orientation fields.

Codepoints are lowercase hexadecimal Unicode scalar values separated by `-`, for example `1f600` or `1f468-200d-1f469`. `EmojiKitchen` also tries `FE0F` variation-selector variants when a lookup fails. A missing metadata file, an unknown operand codepoint, or the absence of a latest combination produces no result URL.

The orientation fields on each combination are authoritative: a JSON file can contain the file emoji as either the left or the right operand. The app reads every `isLatest` entry, resolves its actual left/right pair, and deduplicates the global catalog by normalized ordered pair. This avoids both reversed equations and duplicate grid cells. The keyboard uses the same orientation-aware lookup when the equation is complete and downloads the image in the background.

## 4. App state and persistence

`EmojiRepositoryViewModel` is isolated with `@MainActor`. Its published state includes:

- The current equation: `selectedLeft`, `selectedRight`, and `selectedResultUrl`.
- The visible page: `allMixed`, `basePicker`, or `specificMixed`.
- Loaded combinations, base-emoji categories, and the combinations for the current left emoji.
- `searchText` and the derived `filteredCategorizedBaseEmojis`.
- `recentCombinations` and `favoriteCombinations`.

A `MixedEmojiItem` contains the left emoji, right emoji, and result URL. Its `pairKey` (`left|right`) is the identity used to deduplicate recents and favorites. The global oriented catalog is authoritative for base-picker selection and right-operand randomization; the indexed copy is derived from that same catalog. Randomization excludes the current pair when another valid alternative exists.

Recents and favorites are persisted in `UserDefaults` under:

- `ek_recents_v1`
- `ek_favorites_v1`

Each saved entry is an array of three strings: left emoji, right emoji, and absolute image URL. Recents are limited to 40 items; favorites have no explicit limit. The initial default selection is not added to recents. Clearing an operand or the canvas does not create a new recent entry.

The app search filters base emojis by the emoji text, its metadata keywords, or its category name, using a trimmed, case-insensitive query. Underscores in keywords are treated as spaces. The top field and the field beside the basic tables share the same query; categories without matches are omitted.

## 5. Main app UI

`ContentView` is responsible for presentation only. User actions are delegated to the view model.

- The header shows `left + right = result`, with randomize, copy, favorite, and clear controls. It uses Liquid Glass on iOS/macOS 26 and a standard Material fallback on earlier systems; buttons keep the system control style rather than nesting glass effects.
- Colors and the pasteboard are platform-adaptive: UIKit on iOS and AppKit on macOS. The iOS page-tab style is guarded so macOS uses its automatic tab style.
- `allMixed` shows all loaded combinations.
- `basePicker` shows recents, favorites, and the searchable base-emoji tables.
- `specificMixed` shows combinations for the current left emoji, followed by recent creations and favorites.
- Tapping a combination calls `selectCombination`, which restores its equation.
- Long-pressing a combination opens the favorite/unfavorite context menu.
- The `xmark` badges clear an individual operand; the trash badge clears the whole canvas and remains available when an operand exists but its image has not resolved.

Remote images require network access. An unavailable image is shown as a loading or error placeholder rather than a local fallback image. The HTML prototype has the same explicit fallback and includes the full compact catalog (618 base emojis and 144,345 oriented pairs), with editable operands and batched rendering.

## 6. Keyboard flow

`KeyboardViewController` is deliberately separate from the SwiftUI app:

1. `ISEmojiView` displays the categories from `EmojiList`.
2. A selection is appended to `selectedEmojis`; after two items, the next selection starts a new equation.
3. `updateTopBar` renders the equation.
4. Once two operands exist, `handleCombination` resolves the URL, downloads the image off the main thread, and updates the image view on the main thread.
5. A valid result is copied to the general pasteboard. Tapping the result copies it again and clears the equation.

The keyboard's `countOfRecentsEmojis` setting belongs to `ISEmojiView`; it is separate from the app's persisted recents and favorites.

## 7. Regenerating emoji data

Run the Python scripts from the `Gboard` directory because they use relative paths:

```bash
cd Gboard
python3 split_metadata.py   # writes EmojiData/*.json
python3 generate_emojis.py  # writes EmojiList.swift
```

Both scripts read `emoji_metadata.json.zip` and remove the temporary extracted JSON file when finished. Review the script output after regeneration, and verify that `EmojiData` is still included in the Resources phase of both Xcode targets.

Do not hand-edit generated files when the source metadata changes. Update or replace the source metadata, regenerate, and review the resulting diff. The metadata is attributed to [xsalazar's emoji-kitchen](https://github.com/xsalazar/emoji-kitchen).

## 8. Building and checking changes

Open `Emoji Kitchen.xcodeproj` in Xcode and allow Xcode to resolve the `ISEmojiView` package. The universal `Emoji Kitchen` target uses `SDKROOT = auto` and supports iOS 26.2 and macOS 26.0. Choose an iOS destination for the app or **My Mac** for the native macOS destination. The `Gboard` extension remains iOS-only; its source, package, target dependency, and embed phase are filtered out of macOS builds. `Emoji Kitchen.xcodeproj/macOS.entitlements` enables App Sandbox and network-client access only for macOS so remote images can load. Signing is required to install the app or extension on a device.

For the keyboard, enable **Allow Full Access** so it can fetch remote images and use the pasteboard. On macOS, verify copying through `NSPasteboard`; on iOS, verify `UIPasteboard`.

For the recovered local studio, run `npm ci`, `npm test`, `npm run build`, and `npm run local`; see `Docs/WEB_LOCAL.md` for the autonomous ZIP and all web flows. The legacy pair viewer can still be checked with `python3 -m http.server 8000 --bind 0.0.0.0 --directory WebPreview`; see `WebPreview/README.md` for its regeneration, tests, and remote-image limitations.

There is no automated iOS test target in this repository. A repeatable data-contract check is available with:

```bash
python3 Tests/test_emoji_data.py
python3 Tests/test_web_preview.py
```

The first suite validates orientation, deduplication, resource coverage, FE0F identities, search keywords, and a left-hand candidate for every base emoji. The web suite validates the generated full catalog, URL reconstruction, and editable controls. Neither suite replaces an iOS build or a device/network test. After a change, manually check at least:

- A base emoji from `basePicker` produces a real merged result whose left/right orientation matches the equation; grid cells are not duplicated. Repeat this on both iOS and macOS, including an emoji whose metadata is stored by the other operand.
- Randomize left, right, and both never returns the current pair when another valid alternative exists.
- Search finds emojis by keywords and category names in both search fields and clears correctly.
- Recent and favorite items survive an app restart, including items saved by the older reversed-orientation implementation.
- Tapping a recent/favorite item restores its equation and saved image.
- Each clear control affects only its intended operand or the whole canvas.
- Copy works with a valid result and does nothing without one.
- The keyboard still resolves, displays, copies, and clears combinations.

## 9. Maintenance conventions

- Keep app UI in SwiftUI and keyboard UI in UIKit; do not introduce one into the other target unnecessarily.
- Keep shared metadata/codepoint rules in `EmojiKitchen` so the app and keyboard use the same lookup behavior.
- Keep view-model state changes on the main actor and network work off the UI thread.
- Use `///` documentation for non-obvious contracts and `// MARK` sections for large files.
- Treat `EmojiList.swift` and `EmojiData/*.json` as generated artifacts.
- Update this guide when adding a target, changing persistence keys, or altering the data-generation workflow.
