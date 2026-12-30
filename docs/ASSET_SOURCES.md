# Media sources

Downloaded images are used under the Unsplash License. No Lenskart-owned media, product names, logos, or copy are used. The local filenames below map to their original Unsplash CDN photo IDs.

| Local asset | Source |
| --- | --- |
| `public/media/lifestyle/hero-sunglasses.jpg` | [Unsplash photo 1511499767150-a48a237f0083](https://images.unsplash.com/photo-1511499767150-a48a237f0083) |
| `public/media/lifestyle/portrait-eyewear.jpg` | [Unsplash photo 1574258495973-f010dfbb5371](https://images.unsplash.com/photo-1574258495973-f010dfbb5371) |
| `public/media/lifestyle/fashion-glasses.jpg` | [Unsplash photo 1577803645773-f96470509666](https://images.unsplash.com/photo-1577803645773-f96470509666) |

License terms: [Unsplash License](https://unsplash.com/license).

The homepage currently uses these photographs in an image carousel and editorial image cards. It does not contain video footage; video sections are explicitly labeled as image previews until licensed clips are selected and stored locally.

Original SVG eyewear illustrations in `src/components/eyewear-art.tsx` and the procedural Three.js frame are created for this project and are not third-party assets.

## Virtual try-on assets

| Local asset | Source and license |
| --- | --- |
| `public/mediapipe/face_landmarker.task` | [Official MediaPipe Face Landmarker model](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task); MediaPipe model release under Apache-2.0. |
| `public/mediapipe/wasm/*` | `@mediapipe/tasks-vision` 0.10.17 package; Apache-2.0. |

These assets are served by the application itself. Face tracking does not call a remote inference service. Run `npm run mediapipe:sync` after installing dependencies to copy the WASM files into `public`. That script changes only the exact XNNPACK CPU-delegate INFO line from the WASM stderr callback to `console.info`; all other error messages retain the default `console.error` handling.
