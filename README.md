# Void Cast

> Gesture Intelligence Platform — real-time hand tracking with visual effects in the browser.

![License](https://img.shields.io/badge/license-MIT-green) ![Platform](https://img.shields.io/badge/platform-Chrome%20%2F%20Edge-blue) ![Camera](https://img.shields.io/badge/camera-required-red)

---

## What It Does

Void Cast uses your webcam and MediaPipe's hand-tracking model to turn hand gestures into live visual effects — particle trails, lightning bolts, neon air-drawing, and shape overlays — all rendered on layered HTML5 canvases over a Matrix-style animated background.

---

## Modes

### ▶ Play Mode
| Gesture | Effect |
|---|---|
| Move fingers | Glowing particle trails follow each fingertip |
| Pinch (thumb + index) | Lightning bolt burst + zap sound |
| Both hands visible | Rotating mandala overlay + ambient hum |

### ♥ Shapes Mode
| Gesture | Effect |
|---|---|
| Both hands close together | Heart outline drawn at center |
| Index + middle fingers up (✌) | Peace sign overlay |
| Both fists closed | Star burst explosion |

### ✏ Write Mode
| Gesture | Effect |
|---|---|
| Extend index finger outward | Pen-down — draws neon strokes on canvas |
| Pinch (thumb + index) | Pen-up — lifts the pen |
| Shake open hand side-to-side | Clears the canvas (shake ring indicator shows progress) |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Hand tracking | [MediaPipe Hands](https://google.github.io/mediapipe/solutions/hands) via CDN |
| Camera loop | MediaPipe `Camera` utility |
| Rendering | Three layered `<canvas>` elements (`bgCanvas`, `fxCanvas`, `drawCanvas`) |
| Audio | Web Audio API (oscillator-based zap / pop / hum) |
| Fonts | Syne (display), DM Mono (UI) via Google Fonts |
| Styling | Vanilla CSS with CSS custom properties |
| Scripting | Vanilla JavaScript (no build step) |

---

## File Structure

```
void-cast/
├── index.html      # App shell, canvas elements, HUD markup
├── style.css       # All visual styling (glass UI, splash, animations)
└── script.js       # Hand tracking, gesture logic, render loop, audio
```

---

## Quick Start

No build step needed. Serve the three files from any static file server.

### Option A — VS Code Live Server
1. Open the folder in VS Code.
2. Click **Go Live** (Live Server extension).

### Option B — Python
```bash
python -m http.server 8080
# Open http://localhost:8080
```

### Option C — Node
```bash
npx serve .
```

Then open the URL in **Chrome** or **Edge**, click **Enter Experience**, and grant camera access.

> ⚠️ Camera permission is required. The app does not work over plain `file://` protocol due to browser security restrictions on `getUserMedia`.

---

## How It Works

```
Webcam → MediaPipe Hands → landmark array (21 points/hand)
                                  ↓
                          Gesture classifier
                         /        |         \
                   Play        Shapes       Write
                     ↓            ↓            ↓
              Particles +    Shape SVG    Canvas paths
              Lightning      overlays     (quadratic
              + Mandala                    curves)
                                  ↓
                     Three canvas layers composited
                     over mirrored, darkened video
```

- **`bgCanvas`** — scrolling Matrix rain, speed driven by hand velocity.
- **`fxCanvas`** — per-frame effects (trails, lightning, shapes), composited with `screen` blend mode.
- **`drawCanvas`** — persistent ink strokes in Write mode.
- Hand velocity modulates Matrix rain speed and mandala hum frequency in real time.

---

## Browser Requirements

| Requirement | Detail |
|---|---|
| Browser | Chrome 90+ or Edge 90+ (recommended) |
| Camera | Any webcam; 720p or higher preferred |
| Protocol | `https://` or `localhost` (required for `getUserMedia`) |
| JavaScript | ES2020+ (uses async/await, optional chaining) |

Firefox may work but MediaPipe's WASM model performs best in Chromium-based browsers.

---

## Configuration

All tunable constants live at the top of `script.js`:

| Constant | Default | Effect |
|---|---|---|
| `minDetectionConfidence` | `0.72` | Raise to reduce false positives |
| `minTrackingConfidence` | `0.72` | Raise for steadier tracking |
| `maxNumHands` | `2` | Set to `1` for lower CPU use |
| Camera `width/height` | `1280 × 720` | Reduce for slower machines |

---

## Known Limitations

- Requires strong, even lighting for reliable hand detection.
- High CPU/GPU usage on low-end devices due to MediaPipe WASM + canvas compositing.
- Write mode tracks the first detected hand only.
- No mobile touch fallback — gesture input is camera-only.

---

## License

MIT — do whatever you want, attribution appreciated.
