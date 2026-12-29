export const digits = "0123456789",
  upper = "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  lower = upper.toLowerCase()
export const sets: Record<string, string> = {
  Numbers: digits,
  Binary: "01",
  "English Uppercase": upper,
  "English Lowercase": lower,
  "Mixed Letters and Numbers": upper + lower + digits,
  "Arabic Letters": "ابتثجحخدذرزسشصضطظعغفقكلمنهوي",
  "Arabic Numerals": "٠١٢٣٤٥٦٧٨٩",
  "Mathematical Symbols": "∑∞π√∆≈±×÷∫",
  "Programming Symbols": "{}[]<>/=+#$%&",
  "ASCII Characters": "@#%&*+=-:.",
  "Japanese Characters": "光夢星空花火水風月森雨雪鳥山川桜愛心",
  "Geometric Symbols": "◆◇▲△●○◼□✳✦",
  "Custom Characters": "DREAM",
  "Custom Words": "LOVE DREAM",
  "Custom Sentences": "All we have is now",
  "Names and Personal Messages": "Alex",
  "Unicode Symbols and Emojis": "🌙✨🌞⭐",
  "Secret Message": "You are my universe",
  "Name Portrait": "Luna",
}
export const units = ["Individual Characters", "Complete Words", "Repeated Phrases"]
export const fonts = [
  "JetBrains Mono",
  "IBM Plex Mono",
  "Space Mono",
  "Roboto Mono",
  "Source Code Pro",
  "Inter",
  "Playfair Display",
  "Noto Sans Arabic",
  "Noto Naskh Arabic",
]
export const distributions = [
  "Organic Scatter",
  "Uniform Grid",
  "Adaptive Density",
  "Poisson Disk",
  "Flow Field",
  "Contour Following",
  "Spiral Distribution",
]
export const animations = [
  "Numeric Reveal",
  "Particle Explosion",
  "Reverse Explosion",
  "Matrix Rain",
  "Magnetic Attraction",
  "Wind Formation",
  "Sandstorm",
  "Vortex",
  "Typewriter Reveal",
  "Digital Glitch",
  "Wave Reveal",
  "Galaxy Formation",
  "Depth Emergence",
  "Dissolve and Rebuild",
  "Endless Zoom",
  "Morph Between Images",
  "Breathing Portrait",
  "Interactive Repulsion",
]
export const easing = [
  "Linear",
  "Ease In",
  "Ease Out",
  "Ease In Out",
  "Cubic",
  "Exponential",
  "Spring",
  "Custom Bezier",
]
export const mono: Record<string, string[]> = {
  "Classic Ivory": ["#f0dccb", "#000000"],
  "Pure White": ["#ffffff", "#000000"],
  "Black Ink on White": ["#080809", "#ffffff"],
  "Warm Sepia": ["#f6bb80", "#1d0c00"],
  Silver: ["#d9e1f0", "#070812"],
  Gold: ["#ffcc56", "#110902"],
  "Emerald Matrix": ["#56ff94", "#001307"],
  "Neon Cyan": ["#53f5ff", "#00111b"],
  "Midnight Blue": ["#689dff", "#010325"],
  "Vintage Paper": ["#351908", "#e0c7a5"],
}
export const modes = [
  "Monochrome",
  "Original Colors",
  "Duotone",
  "Custom Gradient",
  "Tri-Tone",
  "Neon Cyberpunk",
  "Golden Luxury",
  "RGB Chromatic",
  "Pastel",
  "Infrared",
  "Rainbow Spectrum",
  "Custom Color Palette",
]
export type Key = {
  t: number
  zoom: number
  panX: number
  panY: number
  roll: number
  ink: string
  opacity: number
  movement: number
}
export type Mark = { x: number; y: number; r: number; v: number }
export const defaults = {
  name: "Untitled Project",
  src: "/portrait.png",
  sourceName: "Portrait.png",
  targets: [] as string[],
  angle: 0,
  flipX: false,
  flipY: false,
  crop: 1,
  offsetX: 0,
  offsetY: 0,
  aspect: "Original",
  cut: "None",
  tolerance: 32,
  marks: [] as Mark[],
  auto: true,
  set: "Numbers",
  text: digits,
  unit: units[0],
  weights: {} as Record<string, number>,
  font: fonts[0],
  customFont: "",
  customName: "",
  size: 7.5,
  min: 2,
  max: 32,
  weight: 600,
  density: 88,
  spacing: 0,
  letter: 0,
  word: 0,
  line: 100,
  opacity: 100,
  variation: 18,
  jitter: 32,
  rotate: 7,
  direction: 0,
  overlap: 3,
  edge: 26,
  detail: 85,
  seed: 4271,
  smart: true,
  distribution: distributions[0],
  mode: modes[0],
  tone: "Classic Ivory",
  ink: "#f0dccb",
  bg: "#000000",
  mid: "#da54fa",
  low: "#283cb8",
  palette: "#3355ff #fa3488 #ffcd73",
  transparent: false,
  brightness: 0,
  contrast: 0,
  saturation: 100,
  exposure: 0,
  gamma: 1,
  black: 0,
  white: 100,
  highlights: 0,
  shadows: 0,
  temperature: 0,
  invert: false,
  glow: 5,
  bloom: 0,
  vignette: 0,
  grain: 0,
  depth: 0,
  anim: animations[0],
  duration: 20,
  fps: 30,
  speed: 1,
  from: 0,
  turbulence: 40,
  gravity: 0,
  attraction: 100,
  delay: 0.5,
  random: 65,
  blur: 15,
  zoom: 1,
  endZoom: 12,
  roll: 0,
  panX: 0,
  panY: 0,
  dof: 0,
  fx: 60,
  fy: 27,
  hold: 3,
  fadeIn: 0,
  fadeOut: 0,
  reverse: false,
  loop: true,
  seamless: false,
  ease: easing[3],
  bezier: [0.42, 0, 0.58, 1],
  keys: [] as Key[],
  movement: 100,
  audio: "",
  audioName: "",
  trim: 0,
  until: 0,
  volume: 80,
  mute: false,
  aIn: 0,
  aOut: 0,
  beat: 0,
  pulse: 0,
  bass: 0,
  hue: 0,
  sync: 0,
  shake: 0,
}
export type Config = typeof defaults
export type Patch = Partial<Config>
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(v, b))
export function source(set: string): Patch {
  const i = Object.keys(sets).indexOf(set)
  return {
    set,
    text: sets[set],
    weights: {},
    unit: units[i === 13 ? 1 : [14, 15, 17, 18].includes(i) ? 2 : 0],
  }
}
export function tone(t: string): Patch {
  const [ink, bg] = mono[t]
  return { tone: t, mode: modes[0], ink, bg }
}
export const presets: Record<string, Patch> = {
  "The Original": {},
  "Numeric Portrait": { size: 8, contrast: 20, density: 95, ...tone("Pure White") },
  "Binary Soul": { ...source("Binary"), ...tone("Silver"), anim: animations[12] },
  "Golden Numbers": { mode: modes[6], glow: 36, anim: animations[7] },
  "Arabic Poetry": {
    ...source("Custom Words"),
    text: "على هذه الأرض ما يستحق الحياة",
    font: fonts[8],
    ...tone("Warm Sepia"),
    anim: animations[5],
  },
  "Love Letters": { ...source("Custom Words"), text: "LOVE", ink: "#ff7997", anim: animations[16] },
  "Digital Identity": { ...source("Mixed Letters and Numbers"), ...tone("Neon Cyan"), anim: animations[9] },
  "Matrix Code": {
    ...source("Japanese Characters"),
    ...tone("Emerald Matrix"),
    distribution: distributions[1],
    anim: animations[3],
  },
  "Midnight Typography": { ...tone("Midnight Blue"), ...source("English Lowercase"), font: fonts[6] },
  "Neon Dreams": { mode: modes[5], glow: 60, ...source("Geometric Symbols") },
  "Cyber Portrait": { mode: modes[7], ...source("Programming Symbols"), anim: animations[9] },
  "Vintage Newspaper": {
    ...tone("Vintage Paper"),
    font: fonts[6],
    ...source("English Lowercase"),
    grain: 30,
    distribution: distributions[1],
  },
  "Ink on Paper": { ...tone("Black Ink on White"), ...source("ASCII Characters") },
  "Colorful Memories": { mode: modes[1], saturation: 135 },
  "Cosmic Dust": {
    ...source("Custom Characters"),
    text: "⋆✧✦",
    mode: modes[4],
    distribution: distributions[6],
    anim: animations[11],
  },
  "Minimal Typography": { size: 18, density: 57, ...tone("Pure White"), ...source("English Uppercase") },
  "Floating Words": {
    ...source("Custom Words"),
    text: "air sky blue",
    depth: 45,
    mode: modes[8],
    anim: animations[16],
  },
  "Secret Message": { ...source("Secret Message"), ...tone("Gold"), endZoom: 24 },
}
export const style = (s: Patch): Patch => {
  const {
    src,
    name,
    targets,
    sourceName,
    angle,
    flipX,
    flipY,
    crop,
    offsetX,
    offsetY,
    aspect,
    cut,
    tolerance,
    marks,
    audio,
    audioName,
    trim,
    until,
    fx,
    fy,
    customFont,
    customName,
    ...rest
  } = s
  return rest
}
export const ratios = ["Original", "9:16", "16:9", "1:1", "4:5", "3:4", "21:9", "3:2"]
export const ratio = (v: string, o: number) =>
  v.includes(":") ? Number(v.split(":")[0]) / Number(v.split(":")[1]) : o
export const dataUrl = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = reject
    r.readAsDataURL(file)
  })
// Keep the sample's saved path independent of the site where the project is opened.
export const imageUrl = (src: string) =>
  src === defaults.src ? import.meta.env.BASE_URL + src.slice(1) : src
export async function loadImage(src: string) {
  if (!src.startsWith("data:image/") && src !== defaults.src) throw Error("Invalid local image")
  const i = new Image()
  i.src = imageUrl(src)
  await i.decode()
  return i
}
export function download(blob: Blob, name: string) {
  const a = document.createElement("a")
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
export const json = (obj: unknown, name: string) =>
  download(new Blob([JSON.stringify(obj)], { type: "application/json" }), name + ".json")
export function tokens(s: Config) {
  let arr =
    s.unit === units[2]
      ? s.text.split(/\n/)
      : s.unit === units[1]
        ? s.text.split(/\s+/)
        : Array.from(
            new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s.text),
            (e) => e.segment,
          )
  return [...new Set(arr.filter((x) => x.trim()))]
}
