# SONA — Neural Text-to-Speech Studio

**SONA** is a zero-cost, browser-first Neural Text-to-Speech and Translation Studio built with Next.js 16 (App Router), React 19, Tailwind CSS v4, Three.js, and GSAP. It combines offline on-device WebGPU/WASM synthesis on desktop with 300+ instant global cloud neural voices, client-side multi-format audio encoding, broadcast mastering, and an integrated any-to-any translator — all with **zero API keys and $0/month operating cost**.

---

## Key Features

### Hybrid Neural Speech Engine
- **Local Neural (Desktop / PC):** Runs **Kokoro-82M** (`kokoro-js`) directly inside a dedicated Web Worker (`WebGPU` fp32 with automatic `WASM` q8 fallback) across 24 curated US & UK English voices. Long scripts are automatically chunked and stitched into seamless 24 kHz PCM audio offline.
- **Instant Cloud (300+ Global Voices, 100+ Languages):** Streams Microsoft Neural voices via `/api/tts/edge` with a 6-hour cached catalog (`/api/tts/voices`), strict Neural voice-ID regex validation, and automatic 3x retry on transient WebSocket drops.
- **Smart Mobile & Data-Saver Routing:** Hydration-safe device detection (`src/lib/deviceCapabilities.js`) automatically routes mobile, tablet, and Save-Data sessions directly to Instant Cloud without downloading 90+ MB local model weights or risking mobile WebKit memory limits.

### Universal Client-Side Audio Export & Broadcast Mastering
- **4 Output Formats (`.mp3`, `.wav`, `.ogg`, `.m4a`):**
  - Instant pass-through with zero re-encoding when the source matches the target format.
  - Off-thread **LAME MP3 (192 kbps)** and **OGG Vorbis** encoding via `wasm-media-encoders` inside a dedicated Web Worker.
  - **M4A (AAC)** encoding via `mediabunny` (WebCodecs) for Apple, CapCut, and Premiere Pro workflows.
  - One-tap **Mobile Native Share** (`navigator.share`) directly to WhatsApp, CapCut, or Drive on supported devices.
- **Browser Broadcast Mastering (`OfflineAudioContext`):** Apply zero-dependency studio processing before export:
  - **Raw:** Untouched original output.
  - **Warm:** 80 Hz high-pass, subtle low-end warmth, 3.2 kHz vocal presence, gentle compression, and -1 dBFS peak normalization.
  - **Cut-through:** 110 Hz high-pass, 300 Hz de-mud, 3.8 kHz clarity boost, 9 kHz air shelf, and punchy broadcast compression for gaming and music beds.

### Any-to-Any Translate & Dub
- **3-Tier Zero-Cost Translation Pipeline:**
  1. **Tier 1 (On-Device AI):** Uses Chrome 138+ / Edge 148+ / Opera 122+ built-in `Translator` and `LanguageDetector` Web APIs when available.
  2. **Tier 2 (Primary Server Route):** `/api/translate` with auto-detect, sentence-aware chunking, and 1-hour in-memory caching.
  3. **Tier 3 (Automatic Fallback):** Seamless fallback to MyMemory public REST API if rate-limited.
- **Dual-Side Speak:** Independent **Speak source** and **Speak translated** buttons with automatic language-to-voice matching across 38+ languages.

### Creator Power-Ups
- **Smart Voice Picker:** Instant search across name, language, locale, accent, tone, and gender, plus language filtering and persistent `localStorage` favorites.
- **Pronunciation Glossary:** Save custom word-to-phonetic replacement rules locally (`localStorage`). Rules are applied silently before synthesis while preserving clean original spelling in your script and exported captions.
- **Auto-Synced Subtitles (`.srt` & `.vtt`):** Export broadcast-formatted, two-line-balanced caption files timed proportionally to the synthesized audio duration.
- **Audio-Reactive Studio UI:** Live FFT `AudioWaveform`, custom Three.js GLSL `WebGLBackground` synced via `audioBus.js`, Dark (`#07080B`) and Warm Off-White Light (`#F1EFE9`) themes, and Lenis + GSAP ScrollTrigger animations.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js `16.5.2` (App Router, JavaScript) + React `19.3.1` |
| Styling & Motion | Tailwind CSS `v4`, GSAP `3.15` (`ScrollTrigger`), Lenis Smooth Scroll, Lucide Icons |
| 3D & Audio Viz | Three.js `0.187`, custom GLSL acoustic field shader, Web Audio API (`AnalyserNode`) |
| Local TTS | `kokoro-js@1.2.1` (WebGPU / ONNX WASM in Web Worker) |
| Cloud TTS | `msedge-tts` (300+ Microsoft Neural voices) |
| Client Audio Export | `wasm-media-encoders` (MP3 / OGG WASM), `mediabunny` (AAC / M4A), `OfflineAudioContext` |

---

## Project Structure

```text
src/
├── app/
│   ├── api/
│   │   ├── translate/route.js       # 3-tier server translation + chunking + cache
│   │   └── tts/
│   │       ├── edge/route.js        # Microsoft Neural TTS with regex guard + 3x auto-retry
│   │       └── voices/route.js      # 6-hour cached 300+ global voice catalog
│   ├── globals.css                  # Dark & Warm Off-White Light theme tokens
│   ├── icon.svg                     # Harmonic soundwave app icon
│   ├── layout.js                    # Root layout, fonts, Theme & SmoothScroll providers
│   └── page.js                      # Main studio entry page
├── components/
│   ├── AcousticDoodles.jsx          # Animated SVG studio microphone doodles
│   ├── ArchitectureSection.jsx      # Hybrid engine architecture overview
│   ├── AudioWaveform.jsx            # Live FFT audio frequency visualizer
│   ├── CustomProgressBar.jsx        # Model download & synthesis progress indicator
│   ├── CustomSelect.jsx             # Custom accessible dropdown control
│   ├── CustomSlider.jsx             # Custom pace & seek range slider
│   ├── ExportAudioMenu.jsx          # Mastering presets, MP3/WAV/OGG/M4A & SRT/VTT menu
│   ├── FooterSection.jsx            # Footer navigation & credits
│   ├── GlossaryDrawer.jsx           # Inline Pronunciation Glossary manager
│   ├── HeroSection.jsx              # Editorial hero & scroll cue
│   ├── Navbar.jsx                   # Fixed header with live engine badge & theme toggle
│   ├── SmoothScrollProvider.jsx     # Lenis + GSAP ticker synchronization
│   ├── StudioSection.jsx            # Speech studio, voice picker & player console
│   ├── ThemeProvider.jsx            # Persistent dark/light theme controller
│   ├── TranslatorPanel.jsx          # Dual-pane Translate & Dub workspace
│   ├── VoiceShowcaseSection.jsx     # Curated voice audition directory
│   └── WebGLBackground.jsx          # Audio-reactive Three.js shader canvas
├── data/
│   └── voices.js                    # Local Kokoro-82M & fallback Edge voice definitions
├── hooks/
│   └── useTTSEngine.js              # Unified local/cloud synthesis & playback state hook
├── lib/
│   ├── audioBus.js                  # Shared Web Audio AnalyserNode bridge
│   ├── audioExport.js               # Mastering, WAV/MP3/OGG/M4A export & Web Share
│   ├── deviceCapabilities.js        # Hydration-safe PC vs. mobile/tablet detection
│   ├── pronunciationGlossary.js     # localStorage glossary rules & replacement engine
│   ├── subtitles.js                 # Synced .srt and .vtt caption generator
│   └── translator.js                # Browser AI + API translator & voice auto-router
├── shaders/
│   └── acousticField.js             # Custom GLSL vertex & fragment shaders
└── workers/
    ├── audioEncoder.worker.js       # Off-thread MP3 & OGG WASM encoder worker
    └── tts.worker.js                # Off-thread Kokoro-82M synthesis worker
```

---

## Getting Started

### Prerequisites
- Node.js `20+`
- npm `10+`

### Installation & Local Development

No environment variables or API keys are required.

```bash
git clone https://github.com/falguni-mondal/Sona
cd sona-tts
npm install --ignore-scripts
npm run dev
```

Open [http://localhost:3000](https://www.google.com/search?q=http%3A%2F%2Flocalhost%3A3000) in your browser.

### Production Build

```bash
npm run build
npm run start
```

---

## API Routes

| Endpoint | Method | Description |
| --- | --- | --- |
| `/api/tts/voices` | `GET` | Returns the normalized catalog of 300+ Microsoft Neural voices (6-hour cache + fallback). |
| `/api/tts/edge` | `POST` | Synthesizes speech (`{ text, voice, speed }`) and returns `audio/mpeg` with 3x retry on transient drops. |
| `/api/translate` | `POST` | Translates text (`{ text, sourceLang, targetLang }`) with auto-detect, chunking, caching, and fallback. |

---

## Deployment

SONA deploys out of the box to **Vercel** (or any Node.js host) on a free tier:

1. Push the repository to GitHub.
2. Import the project in Vercel (Next.js framework preset is detected automatically).
3. Deploy — no environment variables needed.

---

## License

MIT
