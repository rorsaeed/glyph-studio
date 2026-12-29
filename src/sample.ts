import { clamp, type Config, distributions } from "./model"
import type { Picture } from "./vision"
import type { Atlas } from "./atlas"
export const rgb = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255)
export function rng(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
const palettes: Record<string, string[]> = {
  "Neon Cyberpunk": ["#3100be", "#ff199b", "#43feff"],
  "Golden Luxury": ["#7c3003", "#ffb432", "#fff2ac"],
  Infrared: ["#241669", "#fa1329", "#ffed84"],
  "Rainbow Spectrum": ["#4200ec", "#264bff", "#00ffc8", "#deff40", "#ff6010", "#ff0051"],
}
export type SamplingData = Pick<Picture, "d" | "lum" | "w" | "h" | "darkSilhouette">
export type FontData = Pick<Atlas, "lengths" | "avg" | "order" | "total" | "cum" | "n">
export function sample(pic: SamplingData, a: FontData, s: Config) {
  function choose(r: number, l: number) {
    let v = r
    if (s.smart && unweighted) v = clamp(r + 0.44 * (l - 0.5) * (1 - Math.abs(2 * r - 1)))
    let i = 0
    while (i < a.cum.length - 1 && a.cum[i] <= v * a.total) i++
    return a.order[i] + (s.smart && l > 0.63 ? a.n : 0)
  }
  const unweighted = Object.keys(s.weights).length === 0
  const { w, h, d, lum } = pic,
    rand = rng(s.seed),
    dist = distributions.indexOf(s.distribution)
  const bg = rgb(s.bg),
    light = bg[0] * 0.21 + bg[1] * 0.72 + bg[2] * 0.07 > 0.55
  const palette = (
    palettes[s.mode] ??
    (s.mode === "Custom Color Palette"
      ? s.palette.match(/#[0-9a-f]{6}/gi)
      : s.mode === "Duotone"
        ? [s.low, s.ink]
        : [s.low, s.mid, s.ink]) ?? [s.ink]
  ).map(rgb)
  const mono = s.mode === "Monochrome",
    ink = rgb(s.ink),
    original = s.mode === "Original Colors" || s.mode === "Pastel"
  const cell = (85 / s.density) ** 0.72 * (1 - s.overlap / 100) * Math.max(0.24, 1 + s.spacing / 100)
  const advance = Math.max(0.5, a.avg),
    wide = advance > 1.3
  const size = s.size * (wide ? Math.max(0.32, Math.min(0.85, Math.sqrt(2.5 / advance))) : 1)
  let dx = size * advance * cell * (wide ? 1.27 : 1),
    dy = (size * (wide ? 1.35 : 0.94) * cell * s.line) / 100
  const cap = Math.max(1, Math.sqrt((w * h) / (dx * dy) / 315000))
  dx *= cap
  dy *= cap
  const nx = Math.ceil(w / dx),
    ny = Math.ceil(h / dy),
    grid = new Map<number, number[]>(),
    pts: Point[] = []
  const brush = s.marks.length ? new Float32Array(w * h) : new Float32Array(0)
  for (const { x, y, r, v } of s.marks) {
    const rad = r * w
    for (let j = Math.max(0, Math.floor(y * h - rad)); j < Math.min(h, y * h + rad); j++)
      for (let i = Math.max(0, Math.floor(x * w - rad)); i < Math.min(w, x * w + rad); i++) {
        const f = Math.hypot(i - x * w, j - y * h) / rad
        if (f < 1) brush[j * w + i] = v * (1 - f * f)
      }
  }
  function add(x: number, y: number, extra = false) {
    if (!extra && (dist === 0 || dist === 2 || dist === 4 || dist === 5)) {
      const u = x / dx,
        v = y / dy,
        amp = jitter * (wide ? 0.65 : 1.2)
      x += dx * amp * (Math.sin(0.26 * v + 0.064 * u) + 0.55 * Math.sin(0.36 * u - 0.15 * v))
      y += dy * amp * (Math.sin(0.32 * u - 0.12 * v) + 0.45 * Math.cos(0.21 * u + 0.3 * v))
    }
    if (x < 0 || x >= w || y < 0 || y >= h || pts.length >= 320000) return
    const k = Math.floor(y) * w + Math.floor(x),
      p = k * 4
    if (d[p + 3] < 3) return
    const at = (q: number) => lum[k + q] ?? lum[k],
      gx = at(2) - at(-2),
      gy = at(w * 2) - at(-w * 2),
      edge = Math.hypot(gx, gy)
    const local = lum[k] - (at(5) + at(-5) + at(5 * w) + at(-5 * w)) * 0.25
    const detail = (clamp(edge * 1.7 + Math.abs(local) * 2) * s.detail) / 100
    let l = lum[k] + local * s.edge * 0.024
    if (s.invert) l = 1 - l
    l = ((l - s.black / 100) * 100) / Math.max(1, s.white - s.black)
    l =
      clamp((l * 2 ** s.exposure - 0.5) * (1 + s.contrast / 100) + 0.5 + s.brightness / 100) ** (1 / s.gamma)
    l = clamp(l + (l * l * s.highlights - (1 - l) ** 2 * s.shadows) / 140)
    let v = light && !original ? 1 - l : l
    if (pic.darkSilhouette && mono && !light && !s.invert) v = 1 - l
    if (original) v = light ? 1 - v : v
    const m = brush[k] || 0
    if (!extra && dist !== 3) {
      const bonus = (dist === 1 ? 0 : detail) * (dist === 2 ? 1.15 : wide ? 0 : 0.14) + Math.max(0, m)
      if (rand() < bonus) add(x + dx * (rand() - 0.5), y + dy * (rand() - 0.5), true)
      if (bonus > 1) add(x + dx * 0.5, y + dy * 0.5, true)
    }
    if (m < 0 && rand() < -m) return
    if (
      (v < 0.014 && !original) ||
      (dist !== 1 && rand() > clamp(0.53 + v * 1.36 + detail * 0.55 + (dist === 2 ? -0.18 : 0) + m * 0.3))
    )
      return
    if (dist === 3) {
      const i = Math.floor(x / dx),
        j = Math.floor(y / dy),
        id = i + j * nx
      for (let u = -1; u <= 1; u++)
        for (let t = -1; t <= 1; t++) {
          const z = grid.get(id + u + t * nx)
          if (z && ((x - z[0]) / dx) ** 2 + ((y - z[1]) / dy) ** 2 < 0.71) return
        }
      grid.set(id, [x, y])
    }
    const id = choose(rand(), v),
      j = id % a.n
    const fontSize = clamp(
      size *
        (0.845 + 0.185 * v) *
        (1 + (rand() - 0.5) * s.variation * 0.018) *
        (extra ? 0.62 : 1) *
        (wide ? advance / a.lengths[j] : 1),
      s.min,
      s.max,
    )
    let angle = ((s.direction + (rand() * 2 - 1) * s.rotate) * Math.PI) / 180
    if (dist === 4) angle += Math.sin(x * 0.011 + y * 0.006) * 0.72 + Math.cos(y * 0.014) * 0.4
    if (dist === 5) angle += Math.atan2(gy, gx) + Math.PI / 2
    if (dist === 6) angle += Math.atan2(y - h * 0.5, x - w * 0.5) + Math.PI / 2
    const index = (s.mode === "Tri-Tone" ? Math.round(l * 2) / 2 : l) * (palette.length - 1),
      i = Math.floor(index),
      amt = index - i
    const channel = (k: number) => {
      let val = mono
        ? ink[k]
        : palette[i][k] * (1 - amt) + palette[Math.min(i + 1, palette.length - 1)][k] * amt
      if (original) {
        val = d[p + k] / 255 + (l - lum[Math.floor(p / 4)])
        if (s.mode === "Pastel") val = 0.48 + 0.52 * val
      }
      if (s.mode === "RGB Chromatic") val = (id + Math.floor(x / dx)) % 3 === k ? 1 : 0.24
      const gray = original ? l : 0.55
      return clamp(gray + ((val - gray) * s.saturation) / 100 + s.temperature * (1 - k) * 0.003)
    }
    const vignette = 1 - clamp(((x / w - 0.5) ** 2 + (y / h - 0.5) ** 2) * s.vignette * 0.024)
    const alpha =
      (clamp(
        (original ? 0.9 + v * 0.1 : Math.pow(v, 0.79) * 1.5) *
          vignette *
          (0.84 + rand() * 0.27 + ((rand() - 0.5) * s.grain) / 65),
      ) *
        d[p + 3]) /
      255
    if (alpha < 0.012) return
    pts.push({
      x,
      y,
      id,
      size: fontSize,
      angle,
      r: channel(0),
      g: channel(1),
      b: channel(2),
      alpha,
      v,
      z: rand(),
      q: rand(),
    })
  }
  const jitter = dist === 1 ? 0 : s.jitter / (wide ? 230 : 100)
  if (dist === 6) {
    const R = Math.hypot(w, h) / 2,
      n = Math.min(750000, Math.ceil((Math.PI * R * R) / dx / dy))
    for (let i = 0; i < n; i++) {
      const th = i * 2.399963,
        Ri = R * Math.sqrt(i / n)
      add(w / 2 + Ri * Math.cos(th), h / 2 + Ri * Math.sin(th))
    }
  } else if (dist === 3) {
    for (let i = 0; i < nx * ny * 5; i++) add(rand() * w, rand() * h)
  } else
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        add(
          (i + 0.5 + (rand() - 0.5) * jitter + ((j % 2) - 0.5) * jitter * 0.68) * dx,
          (j + 0.5 + (rand() - 0.5) * jitter) * dy,
        )
  return pts
}
export type Point = {
  x: number
  y: number
  id: number
  size: number
  angle: number
  r: number
  g: number
  b: number
  alpha: number
  v: number
  z: number
  q: number
}
