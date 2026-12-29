# Emoji Kitchen

The [Gboard Emoji Kitchen](https://jenniferdaniel.substack.com/p/introducing-emoji-kitchen-) for iOS and macOS, available as a universal standalone app and an iOS custom keyboard extension. Mix your favorite emojis to create unique combinations and paste them anywhere!! (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧

The metadata for the Gboard emoji mashups was provided by [xsalazar's emoji-kitchen](github.com/xsalazar/emoji-kitchen).

The layout for the emoji keyboard extension was provided by [isaced's ISEmojiView](https://github.com/isaced/ISEmojiView), which is a package dependency.

(iOS 26 was tested with Xcode and AltStore. Native macOS support is configured for Xcode but still needs an Xcode build and device/window validation.)

## Estudio web local completo

La versión web recuperada permite crear y exportar stickers **sin la aplicación iOS/macOS**. Incluye 1.943 emojis, búsqueda por categorías y descripciones, estilos Android/iOS con recursos locales, combinaciones de 2 a 8 emojis encadenando pares reales cuando están disponibles, guardado en carpeta y exportación transparente para WhatsApp, iMessage, Signal y Telegram.

- [Guía de uso local y formatos](Docs/WEB_LOCAL.md)
- [Descargar el ZIP autónomo](releases/README.md)
- [Fuentes, límites y derechos](Docs/INVESTIGACION.md)

Para usar el código desde este repositorio:

```bash
npm ci
npm run local
```

El ZIP descargable incluye el build y todos los recursos necesarios; solo requiere Python 3 para el servidor local opcional, no Node.js ni Internet durante el uso. Para más detalles, consulta la guía del ZIP.

## Project documentation

See [Architecture and maintenance](Docs/ARCHITECTURE.md) for the two native targets, the combination data flow, persistence, generated emoji files, and a manual testing checklist. The recovered web studio is documented separately in [WEB_LOCAL.md](Docs/WEB_LOCAL.md).

## Usage

### Visor web anterior de pares

El visor anterior se conserva en `WebPreview` como referencia de pares y tiene instrucciones en [WebPreview/README.md](WebPreview/README.md). El estudio completo anterior es la versión principal; el visor antiguo usa imágenes remotas y no incluye los recursos ni la exportación del estudio.

### Main App
The main app allows you to browse all possible combinations and save them to your clipboard.

![Main App Screenshot](Images/main_app.png)

1. **Browse Combos**: Use the first tab to browse all possible combinations. Tapping one will fill in the equation with the emojis to use.
2. **Browse Categories**: Swipe through the bottom tabs to browse base emojis by category (Smileys, Animals, Food, etc.). The top search box and the field beside the tables filter by emoji text, metadata keywords, or category name.
3. **Select Emojis**: Choose a base emoji on the second tab, or use the **Randomize** buttons (dice icons) to let fate decide. Choosing a base emoji creates a real merged combination.
4. **Recents and Favorites**: The second tab includes horizontal **Recientes** and **Favoritos** sections. The third tab also shows recent creations and favorites below the examples. Tap an item to restore its equation; long-press a combination to add or remove it from favorites.
5. **View Result**: The mixed emoji will appear on the righthand side of the equation.
6. **Copy**: Tap the **Copy** button to save the image to your clipboard.
7. **Clear**: Use the **xmark** badge to clear either operand, or the **trash** badge to clear the whole equation. The trash control remains available while an operand is present, even if its image has not loaded. The star beside the result toggles its favorite state.

Recent and favorite combinations are stored locally in the app and remain available after restarting it.

---

### Keyboard Extension

The keyboard extension brings the Gboard Emoji Kitchen directly into your chat apps (Messages, WhatsApp, Discord, etc.).

![Keyboard Extension Screenshot](Images/keyboard.png)

1. **Enable the Keyboard**: Go to iOS Settings → General → Keyboard → Keyboards → Add New Keyboard → **Emoji Kitchen**.
2. **Allow Full Access**: Tap the keyboard in the list and toggle **Allow Full Access** (Required to fetch images and copy to clipboard).
3. **Activate Keyboard**: Tap the globe icon in the bottom left and select **Emoji Kitchen** from the list.
4. **Mix Emojis**:
   - Tap an emoji to set it as the **left** base.
   - Tap another emoji to set it as the **right** base.
   - The top bar will show your equation: `Emoji + Emoji = Result`.
   - Once a mixed emoji is visible, it is automatically copied to your clipboard and can be pasted as a message attachment.
5. **Clear Equation**:
   - Tap the **Result Image** in the top bar (this will also copy the mixed emoji to your clipboard) to clear the entire equation.

> **Tip:** You can tap the left or right emoji in the top bar to remove just that selection.

---

## Installation

The standalone target supports both iOS and native macOS destinations in Xcode. Select **My Mac** for macOS; the custom keyboard extension remains iOS-only and is excluded from Mac builds. Liquid Glass is used on iOS/macOS 26 with a Material fallback on earlier systems.

### Option 1: Install via IPA
If you don't want to use Xcode, you can install the pre-compiled app using a sideloading tool.

1. Go to the Releases page of this repository.
2. Download the latest `Emoji.Kitchen.ipa` file.
3. Install the IPA using your preferred tool:
   - **[AltStore](https://altstore.io/)** (Recommended)
   - **[Sideloadly](https://sideloadly.io/)**
   - **[TrollStore](https://github.com/opa334/TrollStore)** (If supported by your device/version)

### Option 2: Build IPA from Source

Follow these steps to build the .ipa file yourself using Xcode and a (free!) Apple Developer account. All you need is a valid Apple ID. Developers modifying this source code should use this option.

#### Step 0: Clone the project

1. Open Terminal
2. Clone the project from GitHub using the repository URL

```zsh
git clone https://github.com/krisub/ios-emoji-kitchen.git
```

3. Navigate to the project folder and open the Xcode project or workspace

```zsh
cd ios-emoji-kitchen
open "Emoji Kitchen.xcodeproj"
```

---

#### Step 1: Archive the app in Xcode

1. Open your project in Xcode
2. Select Any iOS Device (arm64) or a generic iOS device as the run destination (not a simulator)
3. In the menu bar, go to `Product` → `Archive`
4. Wait for the archive process to finish. Organizer will open automatically

---

#### Step 2: Go to the archive folder

1. In Finder, press `Cmd + Shift + G` (Go to Folder)
2. Paste this path exactly:

```
~/Library/Developer/Xcode/Archives
```

3. Press Enter
4. Open the folder for today’s date. Inside you will find your `.xcarchive` file

**Note:** Library is hidden by default, so you will not see it if you browse normally

**Note:** Alternatively, to find the .xcarchive file, you can right-click in Organizer → Show in Finder

---

#### Step 3: Find the .app inside the archive

1. Right-click your `.xcarchive`
2. Choose `Show Package Contents`
3. Navigate to:

```
Products/Applications/
```

4. Inside you will find:

```
Emoji Kitchen.app
```

---

#### Step 4: Create the IPA manually

1. Create a folder anywhere, for example on the Desktop, named exactly:

```
Payload
```

2. Copy `Emoji Kitchen.app` into the `Payload` folder

The folder structure should now look like this:

```
Payload/
 └── Emoji Kitchen.app
```

---

#### Step 5: Zip it into an IPA

**Using Finder**

1. Right-click the `Payload` folder
2. Choose `Compress "Payload"`
3. Rename the resulting zip file to `Emoji Kitchen.ipa`

**Using Terminal**

```zsh
cd /path/to/folder/containing/Payload
zip -r Emoji Kitchen.ipa Payload
```

---

#### Step 6: Install the IPA on your device

You can install the IPA using one of the following methods:

* Xcode → Devices and Simulators
* Apple Configurator
* AltStore/Sideloadly/etc. (AltStore is recommended as Sideloadly has known issues with signing app extensions)
* ideviceinstaller (macOS/Linux)

**Notes:**

Regardless of installation method:
* The app will only install on devices tied to your Apple ID
* It will stop launching after approximately 7 days, unless you have a paid Apple developer account
* You will need to re-sign or re-install after expiration
