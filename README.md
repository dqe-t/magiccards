# La Roulette Magique (Magic Cards) 🎡

An educational game designed to help young children learn letters (uppercase/lowercase, letter names, and phonetic sounds) and numbers (1 to 20) with bilingual French and English voice support.  
Built with **Capacitor 6** + **Vite** (HTML5 2D Canvas, Web Audio API, and native H.264 `.mp4` `<video>` playback) targeting **Android**, **iOS**, and **Desktop Web**.

---

## ✨ Features & Multi-Screen Ergonomics

* **Physical Adaptive Scaling (27" Desktop, 10" Tablet, 6" Phone):**
  * **"Real Playing Card" Ceiling on Large Displays (27"):** On a 27-inch monitor, cards maintain their ideal physical size (`210×290 px` at 1080p, $\approx 65 \times 90\text{ mm}$, the exact dimensions of a real playing card).
  * **Unified Card Size on Smaller Screens:** On tablets and mobile phones, card size is determined by the screen width available for 5 cards. This size remains strictly consistent whether 3, 4, or 5 cards are dealt.
  * **Adaptive Touch Configuration Grid:** On desktop monitors, all 26 letters fit on a single row; on tablets and phones, letters automatically wrap into two rows of 13 (and numbers into two rows of 10) for comfortable, child-friendly touch targets.
* **Native Touch, Keyboard & Mouse Support:** Smooth operation via mouse (with custom hand cursor on desktop), keyboard profile switching (`ArrowUp` / `ArrowDown` / `Escape`), and multi-touch on Android/iOS, including full handling for the Android hardware Back button (`@capacitor/app`).

---

## 🎮 Running & Testing

### 1. Launch the Game in Development Mode
```powershell
# Install dependencies once
npm install

# Start Vite development server
npm run dev

# 6-inch phone simulation shortcut (?width=800&height=400&inches=6.0)
.\run_phone_6inch.bat
```

### 2. Run Automated Unit & Integration Tests
```powershell
# Web & Capacitor logic/UI test suite (Vitest)
npm test

# Python asset/build/TTS tooling tests (Pytest)
python -m pytest -v
```

### 3. Run Automated Multi-Screen Screenshot Matrix
Captures game views across 8 device form factors (desktop, tablet, phones, ultrawide) and generates a Markdown inspection report:
```powershell
npm run build
python scripts/capture_screenshots.py
```
Output report: `output/device_screenshots_report.md` (screenshots stored in `output/screenshots/`).

---

## 📦 Build & Distribution (Windows `.exe`, Android & iOS)

### 1. Build Standalone Windows Executable (`.exe`)
Builds a single zero-dependency native Windows GUI executable (~41–43 MB, down from ~189 MB in Godot) powered by Go + Edge WebView2:
```powershell
python scripts/build_exe.py
```
Output: `dist/les_cartes_magiques.exe` (fullscreen by default, or windowed with `--windowed --width 1280 --height 800 --screen-inches 10.1`).

### 2. Build Web Assets & Sync Capacitor
```powershell
npm run cap:sync
```

### 3. Build Signed Android App Bundle (.aab) & Standalone APK (.apk)
#### Android Prerequisites:
1. **Android SDK & Build-Tools:** Android SDK Platform 34 installed (`ANDROID_HOME` or `%LOCALAPPDATA%\Android\Sdk`).
2. **OpenJDK 17:** Installed and configured in `PATH` / `JAVA_HOME`.

Run the automated release build pipeline:
```powershell
python scripts/build_aab.py
```
This script builds the Vite bundle, syncs Capacitor Android, provisions a local signing keystore in `output/keystores/` (gitignored), runs Gradle `bundleRelease` + `assembleRelease`, and outputs:
* **Standalone Release APK (~42–45 MB):** `dist/les_cartes_magiques.apk`
* **Play Store Release AAB (~42–45 MB):** `dist/les_cartes_magiques.aab` (mirrored to `play_store_assets/les_cartes_magiques.aab`)

Install directly to a USB-connected Android device or emulator:
```powershell
adb install -r dist/les_cartes_magiques.apk
```

### 3. Export for iOS (macOS + Xcode)
```bash
npx cap add ios
npm run build && npx cap sync ios
npx cap open ios
```

---

## 🗜️ Package Size Optimization (~42–45 MB Total)

Migrating from Godot 4 (~158 MB APK / ~109 MB AAB) to Capacitor reduces the Android package size by **~72%**:

| Component | Godot Build | Capacitor Build | Savings | Strategy & Settings |
| :--- | :--- | :--- | :--- | :--- |
| **Runtime & App Code** | ~60–80 MB | **~2–4 MB** | **~-74 MB** | Uses Android System WebView + minified Capacitor bridge (no bundled engine `.so`). |
| **Reward Videos** | 59.62 MB (`.ogv`) | **14.80 MB (`.mp4`)** | **-44.82 MB (-75%)** | Hardware-decoded H.264 `.mp4` via `<video>` instead of Ogg Theora `.ogv`. |
| **Voice Clips (`.mp3`)** | 21.27 MB | **21.27 MB** | Preserved | 874 bilingual voice clips encoded at 64 kbps mono. |
| **Fonts + Images** | ~4.84 MB | **~4.84 MB** | Deflate-compressed | 6 bundled TrueType fonts + 11 animal illustrations + SVG icons. |

### High-Quality Master Preservation (`assets_original/`)
All pristine master audio and `.mp4` video source files are archived in `assets_original/` and excluded from web/mobile builds. To re-run the FFmpeg asset optimization pipeline:
```powershell
python scripts/optimize_assets.py
```
