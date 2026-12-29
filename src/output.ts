import type { Config } from "./model"
import { canvas } from "./vision"
import { Renderer } from "./renderer"
import { levels, mixAudio, type Track } from "./audio"
import { baseView, frame, type View, type Scene } from "./motion"
export type Job = {
  format: string
  width: number
  height: number
  samples: number
  quality: number
  dpi: boolean
  paths: boolean
  bitrate: number
  still: boolean
  time: number
  track?: Track
  signal: AbortSignal
  progress: (v: number) => void
}
const blob = (c: HTMLCanvasElement, mime = "image/png", quality = 1) =>
  new Promise<Blob>((resolve, reject) =>
    c.toBlob(
      (b) =>
        b && b.type === mime
          ? resolve(b)
          : reject(Error("This browser cannot encode " + mime + " at this size.")),
      mime,
      quality,
    ),
  )
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))
async function printDpi(b: Blob) {
  const buf = new Uint8Array(await b.arrayBuffer())
  if (b.type === "image/jpeg") {
    if (String.fromCharCode(...buf.slice(6, 10)) !== "JFIF")
      return new Blob(
        [
          buf.slice(0, 2),
          new Uint8Array([255, 224, 0, 16, 74, 70, 73, 70, 0, 1, 1, 1, 1, 44, 1, 44, 0, 0]),
          buf.slice(2),
        ],
        { type: b.type },
      )
    buf.set([1, 1, 44, 1, 44], 13)
    return new Blob([buf], { type: b.type })
  }
  const chunk = new Uint8Array([0, 0, 0, 9, 112, 72, 89, 115, 0, 0, 46, 35, 0, 0, 46, 35, 1, 0, 0, 0, 0])
  let crc = -1
  for (const v of chunk.slice(4, 17)) {
    crc ^= v
    for (let j = 0; j < 8; j++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1
  }
  new DataView(chunk.buffer).setUint32(17, ~crc)
  return new Blob([buf.slice(0, 33), chunk, buf.slice(33)], { type: b.type })
}
const esc = (t: string) =>
  t.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;")
async function outlines(scene: Scene, s: Config) {
  const { create } = await import("fontkit")
  const urls = import.meta.glob(
    "../node_modules/@fontsource/*/files/*-{latin,arabic}-{400,500,600,700,800}-normal.woff2",
    { query: "?url", import: "default" },
  )
  const cache = new Map<string, any>()
  const defs = []
  for (const [i, item] of scene.a.items.entries()) {
    const arabic = /[\u0600-\u06ff]/.test(item.text)
    const name =
      arabic && !s.font.includes("Arabic") ? "noto-sans-arabic" : s.font.toLowerCase().replaceAll(" ", "-")
    const file =
      name +
      "-" +
      (arabic ? "arabic" : "latin") +
      "-" +
      (name === "jetbrains-mono" ? Math.min(800, item.weight) : item.weight >= 600 ? 700 : 400) +
      "-normal.woff2"
    let font = cache.get(file)
    if (!font) {
      const path = Object.keys(urls).find((k) => k.endsWith("/" + file))
      if (!path && s.font !== s.customName) throw Error("Outlines unavailable for this font. Use SVG text.")
      const url = s.font === s.customName ? s.customFont : ((await urls[path!]()) as string)
      font = create(new Uint8Array(await (await fetch(url)).arrayBuffer()))
      cache.set(file, font)
    }
    const { glyphs, positions } = font.layout(item.text),
      em = font.unitsPerEm
    if (glyphs.some((g: any) => !g.id))
      throw Error("Missing glyph outlines. Use SVG text for system fallback characters.")
    const advance = positions.map(
      (pos: any, j: number) =>
        pos.xAdvance + (em * (s.letter + (glyphs[j].codePoints.includes(32) ? s.word : 0))) / 100,
    )
    let x = -advance.reduce((a: number, b: number) => a + b, 0) / 2
    const paths = glyphs.map((g: any, j: number) => {
      const pos = positions[j],
        d = g.path.toSVG(),
        str = '<path transform="translate(' + (x + pos.xOffset) + " " + pos.yOffset + ')" d="' + d + '"/>'
      x += advance[j]
      return str
    })
    defs.push(
      '<g id="g' +
        i +
        '" transform="translate(0 ' +
        item.base +
        ") scale(" +
        1 / em +
        " " +
        -1 / em +
        ')">' +
        paths.join("") +
        "</g>",
    )
  }
  return defs
}
async function svg(scene: Scene, s: Config, j: Job, v: View) {
  const { w, h } = scene.pic,
    k = Math.max(j.width / w, j.height / h)
  const defs = j.paths
    ? await outlines(scene, s)
    : scene.a.items.map(
        (item, i) =>
          '<text id="g' +
          i +
          '" y="' +
          item.base +
          '" text-anchor="middle" font-family="' +
          esc(s.font) +
          '" font-size="1" font-weight="' +
          item.weight +
          '" letter-spacing="' +
          s.letter / 100 +
          '" word-spacing="' +
          s.word / 100 +
          '" direction="' +
          (/[\u0590-\u08ff]/.test(item.text) ? "rtl" : "ltr") +
          '">' +
          esc(item.text) +
          "</text>",
      )
  const parts = [
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' +
      j.width +
      '" height="' +
      j.height +
      '" viewBox="' +
      [(w - j.width / k) / 2, (h - j.height / k) / 2, j.width / k, j.height / k].join(" ") +
      '"><defs>' +
      defs.join("") +
      "</defs>",
  ]
  if (!s.transparent) parts.push('<rect width="' + w + '" height="' + h + '" fill="' + esc(s.bg) + '"/>')
  const n = (a: number) => +a.toFixed(3)
  frame(scene, s, j.time, v, (x, y, size, angle, id, r, g, b, alpha) =>
    parts.push(
      '<use xlink:href="#g' +
        id +
        '" transform="translate(' +
        n(x) +
        " " +
        n(y) +
        ") rotate(" +
        n((angle * 180) / Math.PI) +
        ") scale(" +
        n(size) +
        ')" fill="rgb(' +
        [r, g, b].map((v) => Math.round(v * 255)) +
        ')" opacity="' +
        n(Math.min(1, alpha)) +
        '"/>',
    ),
  )
  parts.push("</svg>")
  return new Blob(parts, { type: "image/svg+xml" })
}
export async function still(scene: Scene, s: Config, j: Job) {
  const { width: w, height: h, format, samples: n } = j
  const v = { ...baseView, still: j.still, sound: j.still ? undefined : levels(j.track, s, j.time) }
  if (format === "SVG") return svg(scene, s, j, v)
  const r = new Renderer(canvas()),
    dest = canvas(w, h),
    g = dest.getContext("2d")!
  g.imageSmoothingEnabled = true
  g.imageSmoothingQuality = "high"
  const step = Math.floor(3072 / n)
  try {
    for (let y = 0; y < h; y += step)
      for (let x = 0; x < w; x += step) {
        j.signal.throwIfAborted()
        const dx = Math.min(step, w - x),
          dy = Math.min(step, h - y)
        r.render(scene, s, j.time, v, w * n, h * n, x * n, y * n, dx * n, dy * n)
        g.drawImage(r.el, x, y, dx, dy)
        j.progress(
          (0.9 * (Math.floor(y / step) * Math.ceil(w / step) + Math.floor(x / step) + 1)) /
            (Math.ceil(h / step) * Math.ceil(w / step)),
        )
        await tick()
      }
    const result = await blob(dest, "image/" + format.toLowerCase(), j.quality / 100)
    return j.dpi && ["PNG", "JPEG"].includes(format) ? printDpi(result) : result
  } finally {
    release(r)
    dest.width = 1
  }
}
function release(r: Renderer) {
  r.dispose()
  r.gl?.getExtension("WEBGL_lose_context")?.loseContext()
  r.el.width = 1
}
export async function supported(
  format: string,
  w: number,
  h: number,
  bitrate: number,
  fps: number,
  alpha: boolean,
) {
  if (format === "GIF" || format === "PNG sequence") return true
  if (!window.VideoEncoder) return false
  const { canEncodeVideo } = await import("mediabunny")
  return canEncodeVideo(format === "WebM" ? "vp9" : "avc", {
    width: w,
    height: h,
    bitrate,
    frameRate: fps,
    alpha: alpha ? "keep" : "discard",
  })
}
export async function video(scene: Scene, s: Config, j: Job) {
  const { width: w, height: h, format, track, signal } = j
  const r = new Renderer(canvas(w, h)),
    frames = Math.max(1, Math.round(s.duration * s.fps))
  async function draw(i: number) {
    signal.throwIfAborted()
    const t = i / s.fps
    r.render(scene, s, t, { ...baseView, sound: levels(track, s, t) }, w, h)
    if (i % 2 === 0) await tick()
  }
  try {
    if (format === "GIF") {
      const { GIFEncoder, quantize, applyPalette } = await import("gifenc")
      const gif = GIFEncoder(),
        g = canvas(w, h).getContext("2d", { willReadFrequently: true })!
      for (let i = 0; i < frames; i++) {
        await draw(i)
        g.drawImage(r.el, 0, 0)
        const pixels = g.getImageData(0, 0, w, h).data,
          palette = quantize(pixels, 256),
          idx = applyPalette(pixels, palette)
        const delay = 10 * (Math.round((100 * (i + 1)) / s.fps) - Math.round((100 * i) / s.fps))
        gif.writeFrame(idx, w, h, { palette, delay, repeat: s.loop ? 0 : -1 })
        j.progress((i + 1) / frames)
      }
      gif.finish()
      return new Blob([gif.bytes()], { type: "image/gif" })
    }
    if (format === "PNG sequence") {
      const { Zip, ZipPassThrough } = await import("fflate")
      const chunks: BlobPart[] = []
      let bytes = 0
      const zip = new Zip((err, data) => {
        if (err) throw err
        chunks.push(data.slice())
        bytes += data.length
      })
      for (let i = 0; i < frames; i++) {
        await draw(i)
        const entry = new ZipPassThrough("frame-" + String(i).padStart(5, "0") + ".png")
        zip.add(entry)
        entry.push(new Uint8Array(await (await blob(r.el)).arrayBuffer()), true)
        if (bytes > 1500000000)
          throw Error("Archive exceeds 1.5 GB. Choose a shorter clip or smaller resolution.")
        j.progress((i + 1) / frames)
      }
      zip.end()
      return new Blob(chunks, { type: "application/zip" })
    }
    const m = await import("mediabunny"),
      webm = format === "WebM"
    const output = new m.Output({
      format: webm
        ? new m.WebMOutputFormat()
        : format === "MOV"
          ? new m.MovOutputFormat()
          : new m.Mp4OutputFormat(),
      target: new m.BufferTarget(),
    })
    const source = new m.CanvasSource(r.el, {
      codec: webm ? "vp9" : "avc",
      bitrate: j.bitrate,
      alpha: s.transparent ? "keep" : "discard",
      keyFrameInterval: 2,
    })
    output.addVideoTrack(source, { frameRate: s.fps })
    let audio
    if (track && !s.mute) {
      if (!webm && !(await m.canEncodeAudio("aac")))
        (await import("@mediabunny/aac-encoder")).registerAacEncoder()
      audio = new m.AudioBufferSource({ codec: webm ? "opus" : "aac", bitrate: 160000 })
      output.addAudioTrack(audio)
    }
    await output.start()
    try {
      if (audio && track) {
        await audio.add(await mixAudio(track, s))
        audio.close()
      }
      for (let i = 0; i < frames; i++) {
        await draw(i)
        await source.add(i / s.fps, 1 / s.fps)
        j.progress((0.99 * (i + 1)) / frames)
      }
      source.close()
      await output.finalize()
      return new Blob([output.target.buffer!], {
        type: webm ? "video/webm" : format === "MOV" ? "video/quicktime" : "video/mp4",
      })
    } catch (e) {
      if (output.state === "started") await output.cancel()
      throw e
    }
  } finally {
    release(r)
  }
}
