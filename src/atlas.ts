import "@fontsource-variable/inter"
import "@fontsource/jetbrains-mono/latin-400.css"
import "@fontsource/jetbrains-mono/latin-500.css"
import "@fontsource/jetbrains-mono/latin-600.css"
import "@fontsource/jetbrains-mono/latin-800.css"
import "@fontsource/jetbrains-mono/latin-700.css"
import "@fontsource/ibm-plex-mono/latin-400.css"
import "@fontsource/ibm-plex-mono/latin-700.css"
import "@fontsource/space-mono/latin-400.css"
import "@fontsource/space-mono/latin-700.css"
import "@fontsource/roboto-mono/latin-400.css"
import "@fontsource/roboto-mono/latin-700.css"
import "@fontsource/source-code-pro/latin-400.css"
import "@fontsource/source-code-pro/latin-700.css"
import "@fontsource/playfair-display/latin-400.css"
import "@fontsource/playfair-display/latin-700.css"
import "@fontsource/noto-sans-arabic/arabic-400.css"
import "@fontsource/noto-sans-arabic/arabic-700.css"
import "@fontsource/noto-naskh-arabic/arabic-400.css"
import "@fontsource/noto-naskh-arabic/arabic-700.css"
import "@fontsource/noto-sans-jp/japanese-400.css"
import { tokens, clamp, type Config } from "./model"
import { canvas } from "./vision"
const custom = new Map<string, FontFace>()
export async function ensureFont(url: string) {
  if (custom.has(url)) return
  if (!url.startsWith("data:")) throw Error("Invalid font data")
  const f = new FontFace("LocalGlyph", await (await fetch(url)).arrayBuffer())
  await f.load()
  custom.forEach((v) => document.fonts.delete(v))
  custom.clear()
  document.fonts.add(f)
  custom.set(url, f)
}
export async function atlas(s: Config) {
  if (s.customFont) await ensureFont(s.customFont)
  const words = tokens(s)
  if (!words.length) throw Error("Enter at least one character.")
  if (words.length > 512) throw Error("Choose up to 512 unique glyphs or words.")
  const name = s.font === s.customName ? "LocalGlyph" : s.font === "Inter" ? "Inter Variable" : s.font
  const family = '"' + name + '", "Noto Sans Arabic", "Noto Sans JP", sans-serif'
  const weights = s.smart ? [s.weight, Math.min(900, s.weight + 200)] : [s.weight]
  const font = (v: number, n: number) => v + " " + n + "px " + family
  await Promise.all(weights.map((v) => document.fonts.load(font(v, 64), words.join(""))))
  const c = canvas(),
    g = c.getContext("2d", { willReadFrequently: true })!
  function setup(v: number, n: number) {
    g.font = font(v, n)
    g.fillStyle = "white"
    g.textAlign = "center"
    g.textBaseline = "alphabetic"
    g.letterSpacing = (s.letter * n) / 100 + "px"
    g.wordSpacing = (s.word * n) / 100 + "px"
  }
  setup(s.weight, 64)
  const lengths = words.map((t) => Math.max(0.32, g.measureText(t).width / 64))
  const max = Math.max(...lengths)
  const em = Math.min(
    80,
    Math.floor(3900 / (max + 1)),
    Math.floor(Math.sqrt(9500000 / ((max + 0.6) * 2 * words.length * weights.length))),
  )
  if (em < 12) throw Error("Shorten the phrase or use Complete Words.")
  const cw = Math.ceil((max + 0.6) * em),
    ch = 2 * em,
    cols = Math.min(Math.floor(4096 / cw), words.length),
    rows = Math.ceil(words.length / cols)
  c.width = cw * cols
  c.height = ch * rows * weights.length
  if (c.height > 4096) throw Error("Use fewer words or shorter phrases.")
  const items = weights.flatMap((weight, row) => {
    setup(weight, em)
    return words.map((text, i) => {
      const x = (i % cols) * cw,
        y = (row * rows + Math.floor(i / cols)) * ch
      g.direction = /[\u0590-\u08ff]/.test(text) ? "rtl" : "ltr"
      const metrics = g.measureText(text),
        base = (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) * 0.5
      g.fillText(text, x + cw / 2, y + ch / 2 + base)
      if ((weight > 700 && name !== "JetBrains Mono") || weight > 800) {
        g.strokeStyle = "white"
        g.lineWidth = em * (weight - (name === "JetBrains Mono" ? 800 : 700)) * 0.00022
        g.strokeText(text, x + cw / 2, y + ch / 2 + base)
      }
      const buf = g.getImageData(x, y, cw, ch).data
      let mass = 0
      for (let j = 3; j < buf.length; j += 4) mass += buf[j]
      return { text, x, y, weight, base: base / em, mass: mass / lengths[i], u: x / c.width, v: y / c.height }
    })
  })
  const order = words.map((_, i) => i)
  if (s.smart) order.sort((a, b) => items[a].mass - items[b].mass)
  let total = 0
  const cum = order.map((i) => (total += clamp(Number(s.weights[words[i]] ?? 1) || 0, 0, 100)))
  if (!total) throw Error("Give at least one character a positive weight.")
  return {
    c,
    items,
    order,
    cum,
    total,
    font,
    em,
    cw,
    ch,
    cols,
    rows,
    n: words.length,
    avg: lengths.reduce((a, b) => a + b) / words.length,
    lengths,
  }
}
export type Atlas = Awaited<ReturnType<typeof atlas>>
