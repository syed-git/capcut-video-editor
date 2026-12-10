# CutStudio — CapCut-Style Web Video Editor

A full-featured, browser-based non-linear video editor (NLE) modeled after CapCut with real-time Canvas compositing, Web Audio mixing, and frame-accurate **MP4 (H.264 + AAC) / WebM / WAV / PNG** export & download.

## Features

- **Multi-Track Timeline & Overlays:** Video, Overlay/PIP, Audio (with waveforms), Text/Captions, Stickers, Effects, and Adjustment tracks; split (`S`/Razor), trim, ripple delete, magnetic snap, markers, In/Out export range, undo/redo, and context menu.
- **Keyframes:** Gold diamond markers on clips with Linear, Ease In, Ease Out, and Ease In-Out interpolation for position, scale, rotation, opacity, and color.
- **Background Removal & Masks:** One-click Smart BG Removal, Chroma Key (green/blue/custom color, tolerance, feather, spill suppression), and 7 geometric masks (Split, Filmstrip, Mirror, Circle, Rectangle, Heart, Star) with feather and invert.
- **Animations & Transitions:** 13 In, 10 Out, and 9 Combo/Loop animations, plus 17 transitions (Cross Dissolve, Fade, Slide, Wipe, Zoom, Whip Spin, Blur, Glitch, Flash, Circle Iris, Split).
- **Speed & Audio:** 0.1x–8x speed, Reverse, Freeze Frame, interactive Speed Curves (Montage, Hero, Bullet, Jump Cut, Flash In/Out, Custom), 8 Voice Changer effects, 3-band EQ, fade in/out, Detach Audio, Text-to-Speech, and Webcam/Screen/Voiceover recorder.
- **Effects, Filters, Color Grading & Text:** 23 video effects, 16 LUT filters, Adjustment layers, Basic + 8-channel HSL + RGB Curves grading, 8 styled text templates, curved text, karaoke captions, Auto Captions (Mic/SRT), and 5 starter templates.
- **Export & Download:** Real downloadable MP4 (WebCodecs H.264 + AAC via `mp4-muxer` with `MediaRecorder` fallback), WebM, WAV audio, and PNG frame snapshots (480p–4K, 24–60 fps).

## Run Locally (Windows PowerShell / macOS / Linux)

Requires Node.js 20+ (no native C++ build tools needed).

```powershell
npm install
npm run dev
```

Open `http://localhost:5173` in Chrome or Edge.
