# Glyph Studio

[Open Glyph Studio in your browser](https://rorsaeed.github.io/glyph-studio/)

A local React and TypeScript editor for turning photographs and illustrations into animated glyphs. It opens on a completed portrait. Press Play to watch the 20-second Numeric Reveal from the beginning.

## Run

Use Node.js 24 and npm. From the project folder run

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. For a production bundle run `npm run build` and serve `dist/` from the root of an HTTPS site. `npm run preview` serves the bundle locally for testing. A file URL cannot load the module worker, font files or vision runtime.

Use current Chrome or Edge on localhost or HTTPS for WebGL2 and WebCodecs. The editor requires no API key, account or upload service. Fonts, the sample photograph, vision models and WebAssembly runtime are served from this project. The page restricts network connections to its own origin and local data and blob URLs.

## Create artwork

1. Click **Upload image**, drop a file, or paste an image. Uploading starts a fresh composition with the Original style. Undo restores your previous composition. Use **Image** for cropping, rotation, mirroring, optional isolation, selective detail painting and Smart auto. Edge removal works best on flat backgrounds. Portrait isolation uses a local person segmentation model.
2. Choose **Characters** or **Presets**. The green text field accepts edits. Each line in Repeated Phrases is a separate unit. Complete Words keeps connected letters together. Frequency values are relative weights. Setting a weight to zero excludes that unit. If text overlaps, lower density or increase spacing. Font size is expressed in a 1536-pixel working space and scales with output.
3. Open **Colors** for Original Colors, monochrome styles or palettes. Try **Effects** for glow or brightness-based parallax. Double-click a slider to restore its initial value.
4. Drag to pan, scroll or pinch to zoom, and double-click to fit. The lens magnifies individual glyphs. Compare reveals the prepared source under a movable split. These viewing controls never enter the export. Select Focus and click the image to set the animation target. Face detection suggests an eye when a face is detected and otherwise uses the center.
5. Scrub the timeline or use **Animation** and **Camera**. The frame arrows step by the project frame rate. The timeline speed menu changes preview speed only. Camera keyframes use absolute camera, motion, opacity and monochrome ink values. Set them in Camera or use the diamond button to capture the current values. Select a diamond to edit its time position by deleting and re-adding it. With no keys the automatic reveal holds from 4 to 7 seconds before zooming. Loop repeats playback. Seamless ping-pong also changes the exported motion.
6. For a morph, select Morph Between Images, then add destination images in order. Interactive Repulsion responds to the pointer in the workspace. Pointer gestures are live interactions and are not recorded. Upload audio in **Audio** for a waveform, trim, fades and band-based effects. The volume, trim, audio-reactive controls and mute state apply to the exported soundtrack and motion.
7. Use **Save project** to download a portable `.glyph.json` and keep a copy in IndexedDB under the current name. Rename projects from the title menu. A later local save under the same name replaces the local entry. Files contain embedded user media, including uploaded fonts and audio. Treat them as private. Preset JSON stores styling separately. Keep any custom font file available when transferring presets.

## Export

- Image exports use the completed artwork or the current timeline frame. Camera zoom is included in the current frame. PNG and JPEG support optional 300 DPI metadata. PNG and WebP support transparency. Anti-aliasing is built into the renderer. The 2× option renders four samples per output pixel in tiles. The final bitmap still needs memory for the full image.
- SVG can use text or font outlines. Text needs compatible installed fonts at viewing time. Outlines use the bundled font subset or your uploaded font when the parser can read it. Unsupported characters, fallback fonts, color emoji and variable fonts may require text or raster export. Vector output omits raster glow and lens blur. Check font permissions before sharing.
- MP4 and MOV use H.264. WebM uses VP9 and supports alpha when the encoder permits. Encoding depends on the browser, hardware and frame size. The app checks support when settings change. A silent GIF or zipped PNG sequence is available without WebCodecs. GIF delays are quantized to hundredths of a second. Sequences stop at 1.5 GB. The bitrate-based file size estimate is approximate.
- Resolution presets set the long edge while preserving the chosen ratio. For example, Original at 4K with the 3:2 sample produces 3840 × 2560. Select 16:9 for 3840 × 2160. A different aspect ratio crops around the center. Video dimensions must be even. Set the desired crop in Image first to preview the framing. Duration and frame rate in Export update the project.
- All encoding runs locally, frame by frame, independent of the live playback rate. Leave the tab open. Very large jobs need substantial RAM and a capable encoder. Try a lower resolution or shorter clip if the browser rejects a configuration. No server-side or FFmpeg video fallback is bundled.

## Shortcuts

| Action | Shortcut |
| --- | --- |
| Play or pause | Space |
| Step one frame | Left or right arrow |
| Undo or redo | Ctrl/Cmd + Z or Shift + Z |
| Save or open | Ctrl/Cmd + S or O |
| Exit preview | Escape |

## Architecture

- `vision.ts` prepares the reference pixels and builds a luminance histogram. `atlas.ts` uses browser text shaping and rasterizes high-resolution glyph cells. `sample.worker.ts` and `sample.ts` generate seeded glyph placements and weights from local image structure. The prepared source is only drawn into the explicit comparison view.
- `motion.ts` evaluates particles, camera transforms, easing and keyframes at a supplied timestamp. `renderer.ts` draws premultiplied instanced quads in WebGL2. Its Canvas 2D fallback is slower and approximates soft effects. The preview adjusts resolution under load. The sampler caps output at 320,000 particles and the atlas accepts up to 512 distinct text units, subject to available space.
- `output.ts` shares the scene and motion evaluator with the editor. It renders each tile or movie frame from the glyphs. Mediabunny muxes timestamped video and audio. `audio.ts` handles Web Audio decoding, frequency analysis and offline mixing.
- The sample portrait was generated for this project. Fonts are supplied by Fontsource. MediaPipe Face Detector and Selfie Segmenter use local copies of the BlazeFace short-range and selfie segmentation models. Font and MediaPipe notices are in `public/licenses/`.

## Verification

The browser checks use Playwright with installed Google Chrome. Start the development server on port 5173, then run `npm test` and `npm run test:motion`. Set `STUDIO_URL` to target another local server. Optional `SAMPLES` points to a scikit-image data folder containing chelsea.png, rocket.jpg and astronaut.png.

For the full reference-timing check, run a production preview on port 4173, then `npm run test:reveal`. The tests write downloads and screenshots to `tests/results/`. Run `python tests/verify.py` with Pillow installed and ffprobe on PATH to reopen images, count vector instances, check ZIP frames, and decode video streams for timing and dimensions. Tests cover representative cases on Chrome. Codec availability, font fallback, mobile memory limits and GPU performance vary by device.

