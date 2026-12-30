# Siri Glasses Virtual Try-On QA Report

## Result

**Implementation and browser smoke checks: PASS. Physical fit calibration: BLOCKED pending device testing.**

The previous "3D Studio" was a manually rotatable showcase and did not use a camera or track a face. The new `/try-on` route runs MediaPipe Face Landmarker locally, maps face landmarks through the camera/photo crop, smooths the estimated head pose, and renders a procedural Three.js frame over the mirrored preview. Product cards, product detail, and store navigation open the real try-on route.

The XNNPACK CPU-delegate message is informational, not a runtime error. MediaPipe's WASM loader sent it to stderr, which the default Emscripten handler maps to `console.error`; Next.js consequently presented it as an error. The asset sync script now changes the console level only for that exact known INFO line. The frame alignment issue was caused by inconsistent preview/landmark coordinates and an unsuitable frame origin/scale. The preview and overlay now share one mirrored, crop-aware CSS-pixel coordinate system; the nose bridge anchors the model and eye-center spacing calibrates its scale.

## Verification

| Check | Status | Evidence |
| --- | --- | --- |
| TypeScript | **PASS** | `npm run typecheck` |
| ESLint | **PASS** | `npm run lint` |
| Unit/regression tests | **PASS** | `npm test` — 14 passed, 0 failed |
| Production build | **PASS** | `npm run build`; `/try-on` emitted as a partially prerendered route |
| Try-on route | **PASS** | Loaded at `http://localhost:3001/try-on`; debug overlay also verified with `?product=aster-eyeglasses-01&debug=1` |
| Local model/WASM assets | **PASS** | Model, WASM loader, and binary returned HTTP 200 |
| Camera and face tracking | **PASS in integrated browser smoke test** | Camera started; live face-tracking state appeared; a warmed sample reported 28 FPS and 26 ms inference per frame |
| Frame and color switching | **PASS** | Changed product shape and color while tracking; no uncaught page errors |
| Photo fallback | **PASS** | A local blank photo produced the expected "No face was found" message; a 1×1 image was rejected before inference |
| Camera cleanup | **PASS** | Stop action returned to the ready state and released the stream |
| Console classification | **PASS** | XNNPACK startup line was observed as `info`; no uncaught page errors |
| Alignment debug inspection | **PASS for integrated-browser sample** | Video 960×720; preview and render buffer 821×616 CSS px at DPR 1; bridge marker approximately (501, 306), with no cover crop |
| Responsive overflow | **PASS** | No horizontal overflow at 320, 375, 390, 430, 768, 1024, 1366, 1440, or 1920 px |
| Physical-device fit accuracy | **BLOCKED** | Requires controlled webcam testing and per-frame optical/fit calibration |

The development-only `?debug=1` overlay now draws a red video-mapped landmark, green viewport-to-local overlay point, and blue actual Three.js-projected bridge. With the provided screenshot processed locally as a photo fixture, the measured projected bridge difference was 0.0 CSS px (0.0% of eye separation). Live camera verification in the latest run was blocked because another app was using the camera; this photo result is not reported as a webcam pass.

The browser reported variable inference speed during model startup (one initial sample was 3 FPS / 245 ms). Warmed runs were faster; actual performance depends on browser, GPU delegate availability, and hardware.

## Implemented behavior

- Local MediaPipe package, model, and WASM assets; no remote face-inference request.
- Camera permission, no-camera, blocked-permission, and camera-in-use error messages.
- Mirrored live preview and landmark-driven 3D frame position, scale, roll, yaw, and pitch estimates.
- A common preview/render coordinate system, crop-aware landmark mapping, nose-bridge model origin, eye-spacing calibration, and time-based pose smoothing.
- Procedural round, rectangular, square, aviator, cat-eye, wayfarer, geometric, oval, and clubmaster frame shapes, with live color switching.
- Photo upload fallback, size and image-dimension checks, local-only processing, and clear/stop controls.
- Camera tracks, animation frames, renderer resources, and photo object URLs are cleaned up when stopped or leaving the page.
- `tests/try-on-fit.test.ts` covers cover/contain/object-position mapping, mirroring, bridge anchoring, eye-spacing scale, matrix-derived head orientation, invalid landmarks/dimensions, minimum image resolution, and pose smoothing.

## Remaining limitations

- The overlay is an approximate style preview, not a measured optical fit or prescription recommendation.
- The frames are procedural Three.js shapes, not calibrated product-specific GLB models. Exact bridge, temple, and real-frame sizing need physical calibration.
- Browser automation used the integrated browser camera environment; alignment was not independently validated on the user's webcam, phone, or physical eyewear. The debug overlay is available in development at `/try-on?product=aster-eyeglasses-01&debug=1`.
- Camera fitting across device-specific browser/permission combinations and sustained low-end mobile performance remains manual QA.
- No face image, video, or landmark data is uploaded or saved by this feature.

## Commands run

- `npm install --save-exact @mediapipe/tasks-vision@0.10.17`
- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run build`
- Browser smoke checks for camera tracking, switching frame/color, local photo handling, static assets, route links, cleanup, and responsive widths.
