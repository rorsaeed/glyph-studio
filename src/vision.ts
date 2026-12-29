import { clamp, ratio, type Config } from "./model"
export function canvas(w = 1, h = 1) {
  const c = document.createElement("canvas")
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}
async function vision() {
  const m = await import("@mediapipe/tasks-vision")
  return { m, files: await m.FilesetResolver.forVisionTasks(import.meta.env.BASE_URL + "wasm") }
}
let detector: import("@mediapipe/tasks-vision").FaceDetector | undefined,
  segmenter: import("@mediapipe/tasks-vision").ImageSegmenter | undefined
export async function suggest(i: HTMLImageElement) {
  const c = canvas(256, (256 * i.height) / i.width),
    ctx = c.getContext("2d")!
  ctx.drawImage(i, 0, 0, c.width, c.height)
  const data = ctx.getImageData(0, 0, c.width, c.height).data
  let sum = 0,
    ss = 0,
    freq = 0
  for (let k = 0; k < data.length; k += 4) {
    const l = data[k + 1] / 255
    sum += l
    ss += l * l
    if (k > 0) freq += Math.abs(l - data[k - 3] / 255)
  }
  const n = data.length / 4,
    mean = sum / n,
    fine = clamp((freq / n) * 14)
  let fx = 50,
    fy = 50
  try {
    if (!detector) {
      const { m, files } = await vision()
      detector = await m.FaceDetector.createFromOptions(files, {
        baseOptions: { modelAssetPath: import.meta.env.BASE_URL + "face.tflite" },
        minDetectionConfidence: 0.4,
      })
    }
    const eyes = detector.detect(c).detections[0]?.keypoints
    if (eyes) {
      fx = Math.round(eyes[0].x * 100)
      fy = Math.round(eyes[0].y * 100)
    }
  } catch {
    /* Center if face detection is unavailable. */
  }
  return {
    fx,
    fy,
    density: Math.round(79 + fine * 19),
    size: Math.round(12 - fine * 5),
    contrast: Math.round(clamp((0.28 - Math.sqrt(ss / n - mean * mean)) * 100, -12, 35)),
    bg: mean > 0.74 ? "#faf7ee" : "#000000",
    ink: mean > 0.74 ? "#151515" : "#f0dccb",
    anim: fy !== 50 ? "Numeric Reveal" : fine > 0.7 ? "Wave Reveal" : "Reverse Explosion",
  }
}
const masks = new WeakMap<HTMLImageElement, HTMLCanvasElement>()
async function portrait(img: HTMLImageElement) {
  let mask = masks.get(img)
  if (mask) return mask
  if (!segmenter) {
    const { m, files } = await vision()
    segmenter = await m.ImageSegmenter.createFromOptions(files, {
      baseOptions: { modelAssetPath: import.meta.env.BASE_URL + "selfie.tflite" },
      outputConfidenceMasks: true,
    })
  }
  const f = Math.min(1, 1024 / Math.max(img.width, img.height))
  mask = canvas(img.width * f, img.height * f)
  const ctx = mask.getContext("2d")!
  ctx.drawImage(img, 0, 0, mask.width, mask.height)
  const result = segmenter.segment(mask)
  try {
    const a = result.confidenceMasks![0].getAsFloat32Array(),
      pixels = ctx.getImageData(0, 0, mask.width, mask.height)
    for (let j = 0; j < a.length; j++) pixels.data[j * 4 + 3] *= clamp((a[j] - 0.28) * 2.3)
    ctx.putImageData(pixels, 0, 0)
  } finally {
    result.close()
  }
  masks.set(img, mask)
  return mask
}
export async function prepare(i: HTMLImageElement, s: Config, aspect?: number) {
  const turn = s.angle % 180 !== 0,
    iw = turn ? i.height : i.width,
    ih = turn ? i.width : i.height,
    r = aspect || ratio(s.aspect, iw / ih)
  const c = canvas(1536 * Math.min(1, r), 1536 * Math.min(1, 1 / r)),
    { width: w, height: h } = c
  const g = c.getContext("2d", { willReadFrequently: true })!,
    scale = Math.max(w / iw, h / ih) * s.crop
  const pic = s.cut === "Isolate portrait" ? await portrait(i) : i
  g.translate(w * (0.5 + s.offsetX / 100), h * (0.5 + s.offsetY / 100))
  g.scale(s.flipX ? -1 : 1, s.flipY ? -1 : 1)
  g.rotate((s.angle * Math.PI) / 180)
  g.drawImage(pic, (-i.width * scale) / 2, (-i.height * scale) / 2, i.width * scale, i.height * scale)
  const pix = g.getImageData(0, 0, w, h),
    d = pix.data,
    N = w * h
  if (s.cut === "Remove edge background") {
    const queue = new Int32Array(N)
    for (const corner of [0, w - 1, N - w, N - 1]) {
      let a = 0,
        b = 0
      const k = 4 * corner
      function visit(p: number) {
        const j = p * 4
        if (
          d[j + 3] &&
          (d[j] - d[k]) ** 2 + (d[j + 1] - d[k + 1]) ** 2 + (d[j + 2] - d[k + 2]) ** 2 <=
            (s.tolerance * 3) ** 2
        ) {
          d[j + 3] = 0
          queue[b++] = p
        }
      }
      visit(corner)
      while (a < b) {
        const p = queue[a++]
        if (p % w) visit(p - 1)
        if (p % w !== w - 1) visit(p + 1)
        visit(p - w)
        visit(p + w)
      }
    }
    g.putImageData(pix, 0, 0)
  }
  const lum = new Float32Array(N),
    hist = new Uint32Array(256)
  let count = 0
  for (let j = 0; j < N; j++) {
    const k = j * 4,
      l = 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]
    lum[j] = l / 255
    if (d[k + 3]) {
      hist[Math.round(l)]++
      count++
    }
  }
  function percentile(v: number) {
    let n = 0
    for (let j = 0; j < 256; j++) {
      n += hist[j]
      if (n >= count * v) return j / 255
    }
    return 1
  }
  const lo = s.auto ? percentile(0.012) * 0.82 : 0,
    hi = s.auto ? percentile(0.993) * 0.85 + 0.15 : 1
  if (hi - lo > 0.27) for (let j = 0; j < N; j++) lum[j] = clamp((lum[j] - lo) / (hi - lo))
  return {
    c,
    d,
    lum,
    w,
    h,
    darkSilhouette: count < N * 0.98 && percentile(0.99) < 0.1,
    original: [Math.round(ih * r > iw ? iw : ih * r), Math.round(ih * r > iw ? iw / r : ih)],
  }
}
export type Picture = Awaited<ReturnType<typeof prepare>>
