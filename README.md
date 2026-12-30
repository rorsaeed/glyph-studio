<h1 align="center">
  <img src="public/glyph.svg" width="34" height="34" alt=""> Glyph Studio
</h1>

<p align="center">
  Turn a photo into a moving portrait made of letters, numbers, or your own words.
</p>

<p align="center">
  <strong><a href="https://rorsaeed.github.io/glyph-studio/">Open the live demo ↗</a></strong>
  &nbsp; · &nbsp; <a href="#preset-gallery">Preset gallery</a>
  &nbsp; · &nbsp; <a href="#run-locally">Run locally</a>
  &nbsp; · &nbsp; <a href="docs/README.ar.md" lang="ar">العربية</a>
</p>

[![Glyph Studio comparing the original portrait on the left with a portrait drawn in digits on the right. The character controls and animation timeline surround the canvas.](docs/images/editor.png)](https://rorsaeed.github.io/glyph-studio/)

**Try it with the sample portrait.** Press **Play** to watch the 20-second *Numeric Reveal*. Pause and select **Compare original**, then move the pointer across the canvas to see how the digits follow the light and shadow in the photograph.

Glyph Studio runs in your browser. Image processing, face detection, and video encoding happen on your device. You can start without an account or API key.

## Preset gallery

Open **Presets** and choose any of these four styles. Each example uses the same sample portrait. Select an image to inspect the individual characters.

| **Matrix Code** | **Golden Numbers** |
| :---: | :---: |
| [![Green Japanese characters arranged in a grid](docs/images/matrix-code.webp)](docs/images/matrix-code.webp) | [![Glowing gold digits tracing the face and hair](docs/images/golden-numbers.webp)](docs/images/golden-numbers.webp) |
| **Neon Dreams** | **Digital Identity** |
| [![Geometric symbols in magenta and cyan](docs/images/neon-dreams.webp)](docs/images/neon-dreams.webp) | [![Cyan letters and numbers on deep blue](docs/images/digital-identity.webp)](docs/images/digital-identity.webp) |

## Make your own portrait

1. **Choose an image.** Drop a JPG, PNG, WebP, or AVIF onto the canvas, paste it, or select **Upload image**. In **Image**, crop the composition or choose **Background → Isolate portrait**.
2. **Choose the text.** In **Characters**, set **Character source** to **Custom Words** and type a short phrase. For connected scripts such as Arabic, use **Complete Words** and a matching font such as **Noto Naskh Arabic**.
3. **Shape the details.** Adjust **Density** and **Spacing** to separate overlapping words. Use **Magnify** to check the lettering, then choose a palette in **Colors**.
4. **Animate the result.** Pick one of 18 motion presets in **Animation**. Use **Focus** to select a point on the canvas, or add camera keyframes with the diamond on the timeline.
5. **Keep an editable copy.** **Save project** downloads a `.glyph.json` file and saves a copy in this browser when storage is available. **Export** creates a finished image or video.

> **Sharing a project?** Project files can contain your images, audio, and uploaded fonts. To share just the look, export a preset from **Presets**. Anyone using a custom font will need their own copy.

<details>
<summary><strong>Editing tips and playback controls</strong></summary>

- **Image** starts a new composition when you upload a file. Undo restores the previous one. **Smart auto** suggests settings based on the image. Edge removal works best against a flat background.
- **Characters** treats each line in **Repeated Phrases** as one unit. Frequencies are relative weights. A weight of zero excludes a unit. Font sizes scale from a 1536-pixel working space.
- **Distribution** offers seven placement algorithms. Try **Uniform Grid** for aligned columns or **Flow Field** for curves. Double-click a slider to reset it.
- **Canvas** supports drag to pan, scroll or pinch to zoom, and double-click to fit. These view controls stay out of exports. Use **Camera** for a zoom that appears in the video.
- **Camera** keyframes capture absolute values. To retime a keyframe, delete it and add it at the new position. Without keyframes, the default reveal holds from 4 to 7 seconds before zooming.
- **Animation** can morph through several images in the order you add them. **Interactive Repulsion** responds to the pointer during editing. Exports omit pointer gestures.
- **Audio** lets you trim a track, fade it in or out, and drive motion with frequency bands. Mute and volume settings carry through to the soundtrack.
- **Playback speed** affects the preview only. Seamless ping-pong also changes the exported motion. Changing duration or frame rate in **Export** updates the project.
- **Local projects** are stored in IndexedDB by name. Rename a project from the title menu before saving to keep both versions.

| Action | Shortcut |
| --- | --- |
| Play or pause | `Space` |
| Step one frame | `←` or `→` |
| Undo / redo | `Ctrl/Cmd + Z` / `Ctrl/Cmd + Shift + Z` |
| Save / open | `Ctrl/Cmd + S` / `Ctrl/Cmd + O` |
| Exit preview | `Esc` |

</details>

## Export formats

| Output | Formats | What to know |
| --- | --- | --- |
| Still image | PNG, JPEG, WebP | Choose the completed artwork or the current frame with camera zoom. PNG and WebP support transparency. PNG and JPEG offer 300 DPI metadata. |
| Vector | SVG | Keep editable text or convert glyphs to paths. Outlines depend on font support. Glow and lens blur are omitted. |
| Video | MP4, MOV, WebM | MP4 and MOV use H.264. WebM uses VP9 and can preserve transparency with a compatible encoder. |
| Animation | GIF, ZIP of PNG frames | Both work without WebCodecs. GIF is silent. PNG sequences stop at 1.5 GB. |

Use a recent Chrome or Edge for WebGL 2 and WebCodecs. Available encoders depend on the browser and hardware. Keep the tab open until the download finishes.

<details>
<summary><strong>Resolution, quality, and troubleshooting</strong></summary>

- Resolution presets set the long edge. The 3∶2 sample at 4K produces 3840 × 2560. Choose a 16∶9 crop in **Image** for 3840 × 2160. Video dimensions must be even.
- The 2× option renders four samples per pixel in tiles. The final bitmap still needs enough memory for the full image. If an export fails, try a lower resolution or a shorter clip.
- SVG text needs compatible fonts on the viewing device. For fallback characters, variable fonts, or color emoji, check the result before sharing. A raster export preserves the rendered appearance.
- GIF frame delays use hundredths of a second. Video file size estimates depend on the selected bitrate.

</details>

## Run locally

Use **Node.js 24**, npm, and Git.

```sh
git clone https://github.com/rorsaeed/glyph-studio.git
cd glyph-studio
npm ci
npm run dev
```

Open the localhost URL printed by Vite. To test a production build, run `npm run build` followed by `npm run preview`. Serve `dist/` over HTTPS or localhost so the worker, fonts, and WebAssembly runtime can load.

The [GitHub Pages workflow](.github/workflows/pages.yml) builds with the repository name as the Vite base path and deploys `dist/` on pushes to `main`.

<details>
<summary><strong>Browser tests and export verification</strong></summary>

Install Google Chrome and start the development server on port 5173. In another terminal, run these checks in order. The motion tests reuse an image produced by the first suite.

```sh
npm test
npm run test:motion
```

Set `STUDIO_URL` for a different development server. Optionally set `SAMPLES` to a scikit-image data folder containing `chelsea.png`, `rocket.jpg`, and `astronaut.png`.

For the full reveal, serve a production build on port 4173 with `npm run preview`, then run `npm run test:reveal` in another terminal. Screenshots and downloads go to `tests/results/`.

With Pillow installed and `ffprobe` on your PATH, run `python tests/verify.py` to check image dimensions, SVG outlines, PNG frame counts, and video timing.

</details>

<details>
<summary><strong>Rendering pipeline and credits</strong></summary>

The editor uses React and TypeScript. The preview and export share the same scene and motion calculations.

| Stage | Implementation |
| --- | --- |
| Prepare | [vision.ts](src/vision.ts) processes the source image. [atlas.ts](src/atlas.ts) uses browser text shaping to draw up to 512 distinct text units, subject to available space. |
| Place | [sample.worker.ts](src/sample.worker.ts) runs the [sampler](src/sample.ts) off the main thread and places up to 320,000 glyphs based on image detail. |
| Animate | [motion.ts](src/motion.ts) evaluates particles and camera keyframes. [renderer.ts](src/renderer.ts) draws them with WebGL 2 or a slower Canvas 2D fallback. |
| Export | [output.ts](src/output.ts) renders each frame or tile. [audio.ts](src/audio.ts) handles decoding and mixing. Mediabunny combines the audio and video streams. |

The sample portrait was generated for Glyph Studio. Fontsource supplies the fonts. MediaPipe runs the bundled BlazeFace short-range and selfie segmentation models locally.

</details>

## License

Glyph Studio’s source code is available under the [MIT License](LICENSE.txt). Third-party libraries, fonts, and models retain their own licenses. See the [font and MediaPipe notices](public/licenses/).
