# Siri Glasses Try-On Alignment Report

## Result

**Coordinate regression checks and local-photo alignment check: PASS. Live webcam verification: BLOCKED because the camera is already in use. Physical-device optical calibration: BLOCKED.**

## Root causes

### XNNPACK message shown as an error

MediaPipe's WASM runtime writes its informational XNNPACK CPU-delegate startup line to stderr. Emscripten's default `Module.printErr` routes stderr to `console.error`, so the Next.js development console classified an informational startup message as an error. This was a logging-level mismatch, not a failed inference or thrown application exception.

### The reported page-offset hypothesis

The current source did **not** add `getBoundingClientRect().left` or `.top` to the landmark before rendering. `calculateFramePose` produced preview-local CSS pixels; the orthographic Three.js camera converted those pixels to world coordinates, and the DOM positioned the canvas in the page once. Therefore, a 176 px preview page offset was not being double-counted by the current frame-translation calculation.

The concrete coordinate defect was that renderer sizing and landmark mapping used the outer `.tryon-stage` border-box, while the video and canvas occupy its smaller inner content box. That mixed sizes (about 1.6 px total width/height in the inspected browser layout) but did not explain a 170–180 px shift. The previous debug overlay also assigned the detected bridge point to both the “nose” and “model” markers, so it did not measure the model's actual projection.

## Changes

- Updated `scripts/sync-mediapipe-assets.mjs` to classify only the exact known XNNPACK INFO message as `console.info`; other WASM errors retain their normal error level.
- Sized the renderer and mapped landmarks from the actual canvas/video CSS-pixel rectangle rather than the outer stage border-box.
- Added viewport-to-local and local-to-viewport transforms for diagnostics. Container `left`/`top` values are used only to place diagnostic markers; they are not added to model-render coordinates.
- Maps against the displayed element's computed `object-fit` and `object-position`, including percentage/keyword positions and pixel offsets.
- Anchored the frame model origin at the nose bridge and calibrated its scale from eye-center spacing.
- Used facial transformation matrix orientation when available and time-based position/angle smoothing for steadier tracking across frame rates.
- Replaced the misleading debug bridge marker with three development-only markers: red maps the detected bridge onto the video, green shows its viewport-to-overlay-local conversion, and blue shows the actual Three.js-projected model origin.
- Added video, canvas, stage, raw landmark, local/viewport, projected bridge, and pixel-difference values to the development-only `?debug=1` overlay.
- Expanded focused mapping, container-offset, scroll, DPR, calibration, orientation, and smoothing regression tests.

## Verification performed

| Check | Result |
| --- | --- |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS |
| `npm test` | PASS — 14 tests, 0 failures |
| `npm run build` | PASS |
| Container offsets 0, 176, and 300 px plus page scrolling | PASS — local point unchanged |
| CSS pixel mapping at DPR 1, 1.25, 2, and 3 | PASS — local point unchanged |
| Face detection and projected bridge using the supplied screenshot as a local photo fixture | PASS — **0.0 CSS px** difference |
| Eye-separation-relative threshold for that photo fixture | PASS — 0.0 px measured vs. 2.49 px threshold (5% of 49.8 px eye separation) |
| Browser camera start in this verification run | BLOCKED — browser returned “camera is already in use by another app” |
| Camera/frame/color live-webcam retest | BLOCKED by camera availability; not claimed as passed |
| Responsive overflow check at 320, 375, 390, 430, 768, 1024, 1366, 1440, and 1920 px | PASS in earlier browser checks; no layout redesign was made |

For the local photo fixture, the debug overlay reported: raw bridge `(0.2825, 0.3973)`, mapped local `(172.3, 244.1)`, video viewport `(980.8, 330.5)`, overlay-local `(647.6, 244.1)`, projected model-local `(172.3, 244.1)`, and model viewport `(980.8, 330.5)`. The viewport x includes the actual video rect left once; model drawing remains local to the canvas.

Run the development server and open `/try-on?product=aster-eyeglasses-01&debug=1` to inspect the diagnostic overlay.

## Limitations

The photo fixture verifies browser-side detection and coordinate/projection agreement, but it does not substitute for a live webcam retest. Close the other app using the camera and retry **Start camera** for that check. The result also does not certify accurate fit across physical webcams, phones, face shapes, or head-motion extremes. Frames remain procedural shapes rather than dimensionally calibrated product GLB models. Optical fit, bridge contact, temple placement, and lens reflections need per-product modeling and physical-device validation.

Face video, photos, and landmarks are processed locally by this feature and are not uploaded.
