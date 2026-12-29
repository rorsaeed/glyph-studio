import { animations, clamp, type Config, type Key } from "./model"
import { rgb, type Point } from "./sample"
import type { Picture } from "./vision"
import type { Atlas } from "./atlas"
export type Scene = { pic: Picture; a: Atlas; points: Point[]; others: Point[][] }
export type View = { zoom: number; x: number; y: number; mouse?: number[]; sound?: number[]; still?: boolean }
export const baseView: View = { zoom: 1, x: 0, y: 0 }
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (x: number) => x * x * (3 - 2 * x)
export function ease(s: Config, x: number) {
  switch (s.ease) {
    case "Linear":
      return x
    case "Ease In":
      return x * x
    case "Ease Out":
      return 1 - (1 - x) ** 2
    case "Cubic":
      return x ** 3
    case "Exponential":
      return x === 0 ? 0 : 2 ** (10 * x - 10)
    case "Spring":
      return x === 1 ? 1 : 1 - Math.cos(x * 11) * Math.exp(-6 * x)
    case "Custom Bezier": {
      const [a, b, c, d] = s.bezier,
        curve = (t: number, p: number, q: number) => 3 * t * (1 - t) * ((1 - t) * p + t * q) + t ** 3
      let lo = 0,
        hi = 1
      for (let i = 0; i < 14; i++) {
        const m = (lo + hi) / 2
        if (curve(m, a, c) < x) lo = m
        else hi = m
      }
      return curve((lo + hi) / 2, b, d)
    }
    default:
      return smooth(x)
  }
}
export function timing(s: Config, t: number) {
  const u = clamp(t / s.duration),
    f = s.reverse ? 1 - u : u
  const p = s.seamless ? 1 - Math.abs(f * 2 - 1) : f
  const delay = Math.min(s.delay, s.duration * 0.25),
    finish = Math.min(0.95 * s.duration, delay + (s.duration * 0.175) / s.speed)
  const start = Math.min(finish + s.hold, s.duration * 0.9)
  return {
    p,
    time: p * s.duration,
    delay,
    finish,
    z: ease(s, clamp((p * s.duration - start) / (s.duration - start))),
  }
}
export function camera(s: Config, t: number) {
  const { p, z } = timing(s, t)
  const key = (t: number, zoom: number, scale: number): Key => ({
    t,
    zoom,
    panX: s.panX * scale,
    panY: s.panY * scale,
    roll: s.roll * scale,
    opacity: s.opacity,
    ink: s.ink,
    movement: s.movement,
  })
  const k = s.anim === "Endless Zoom" ? p : z,
    defaultZoom =
      s.anim === "Particle Explosion" ||
      s.anim === "Morph Between Images" ||
      s.anim === "Interactive Repulsion" ||
      s.anim === "Breathing Portrait"
        ? s.zoom
        : s.zoom * (s.endZoom / s.zoom) ** k
  if (!s.keys.length) return key(t, defaultZoom, k)
  const ks = [key(0, s.zoom, 0), ...s.keys, key(s.duration, s.endZoom, 1)]
  const time = p * s.duration
  const exact = s.keys.find((k) => Math.abs(k.t - time) < 0.00001)
  if (exact) return exact
  let i = 0
  while (i < ks.length - 2 && ks[i + 1].t <= time) i++
  const a = ks[i],
    b = ks[i + 1],
    u = ease(s, clamp((time - a.t) / Math.max(0.001, b.t - a.t)))
  const aa = rgb(a.ink),
    bb = rgb(b.ink),
    ink =
      "#" +
      aa
        .map((v, i) =>
          Math.round(clamp(mix(v, bb[i], u)) * 255)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("")
  return {
    t,
    zoom: Math.max(0.1, mix(a.zoom, b.zoom, u)),
    panX: mix(a.panX, b.panX, u),
    panY: mix(a.panY, b.panY, u),
    roll: mix(a.roll, b.roll, u),
    movement: mix(a.movement, b.movement, u),
    opacity: mix(a.opacity, b.opacity, u),
    ink,
  }
}
export function transform(s: Config, t: number, v: View, w: number, h: number) {
  const cam = v.still
    ? { zoom: 1, panX: 0, panY: 0, roll: 0, opacity: s.opacity, movement: 100, ink: s.ink }
    : camera(s, t)
  const beat = v.sound?.[0] || 0
  const zoom = cam.zoom * v.zoom * (1 + s.shake * 0.0015 * beat),
    rot = (cam.roll * Math.PI) / 180
  const offsetX = w * (0.5 + v.x + ((0.5 - s.fx / 100) * (cam.zoom - 1) + cam.panX / 100) * v.zoom)
  const offsetY = h * (0.5 + v.y + ((0.5 - s.fy / 100) * (cam.zoom - 1) + cam.panY / 100) * v.zoom)
  return { cam, zoom, rot, offsetX, offsetY }
}
export function unproject(s: Config, t: number, v: View, w: number, h: number, x: number, y: number) {
  const { zoom, rot, offsetX, offsetY } = transform(s, t, v, w, h)
  const dx = (x * w - offsetX) / zoom,
    dy = (y * h - offsetY) / zoom
  return [
    0.5 + (dx * Math.cos(rot) + dy * Math.sin(rot)) / w,
    0.5 + (dy * Math.cos(rot) - dx * Math.sin(rot)) / h,
  ]
}
export type Draw = (
  x: number,
  y: number,
  size: number,
  angle: number,
  id: number,
  r: number,
  g: number,
  b: number,
  alpha: number,
  soft: number,
) => void
export function frame(scene: Scene, s: Config, t: number, v: View, draw: Draw) {
  const {
    points,
    others,
    a,
    pic: { w, h },
  } = scene
  const { cam, zoom, rot, offsetX, offsetY } = transform(s, t, v, w, h)
  const { p, time, finish, delay } = timing(s, t),
    mode = v.still ? -1 : animations.indexOf(s.anim)
  const [beat, bass, treble] = v.sound || [0, 0, 0],
    fade = v.still
      ? 1
      : Math.min(
          s.fadeIn ? clamp(time / s.fadeIn) : 1,
          s.fadeOut ? clamp((s.duration - time) / s.fadeOut) : 1,
        )
  const cos = Math.cos(rot),
    sin = Math.sin(rot),
    dir = (s.from * Math.PI) / 180,
    dc = Math.cos(dir),
    ds = Math.sin(dir),
    turb = s.turbulence * 0.01
  const moving = cam.movement * 0.01,
    ink = rgb(cam.ink),
    tint = s.mode === "Monochrome" && s.keys.length && !v.still
  const f = clamp((time - delay) / Math.max(0.01, finish - delay) + s.sync * 0.002 * beat)
  const phase = p * others.length,
    ix = Math.floor(phase),
    src = mode === 15 && ix > 0 ? others[ix - 1] : points,
    dst = mode === 15 && others.length ? others[Math.min(ix, others.length - 1)] : null
  const morph = ease(s, phase - ix),
    n = dst ? Math.max(src.length, dst.length) : src.length
  if (mode >= 0 && mode <= 12 && mode !== 1 && time <= delay) return
  for (let j = 0; j < n; j++) {
    const o = src[j % src.length] || dst?.[j]
    if (!o) continue
    let { x, y, angle, size, id, alpha, r, g, b } = o
    const { z, q } = o
    let blurX = 0,
      blurY = 0
    if (dst) {
      const tar = dst[j % dst.length] || o
      x = mix(x, tar.x, morph)
      y = mix(y, tar.y, morph)
      size = mix(size, tar.size, morph)
      angle = mix(angle, tar.angle, morph)
      alpha = mix(j < src.length ? alpha : 0, j < dst.length ? tar.alpha : 0, morph)
      r = mix(r, tar.r, morph)
      g = mix(g, tar.g, morph)
      b = mix(b, tar.b, morph)
      if (morph > 0.5) id = tar.id
    } else if (mode === 16) {
      const c = Math.sin(p * 12.566 + o.v) * 0.009 * moving
      x += (x - w * 0.5) * c
      y += (y - h * 0.5) * c
    } else if (mode === 17 && v.mouse) {
      const dx = x - v.mouse[0] * w,
        dy = y - v.mouse[1] * h,
        R = Math.hypot(dx, dy) + 0.001
      const k = (Math.max(0, w * 0.14 - R) / R) * moving * (v.mouse[2] ?? 1)
      x += dx * k
      y += dy * k
    } else if ((mode >= 0 && mode <= 12 && (f < 1 || mode === 1)) || mode === 13) {
      const u =
        mode === 1
          ? 1 - clamp((time - delay) / ((s.duration * 0.76) / s.speed))
          : mode === 13
            ? Math.abs(p * 2 - 1)
            : f
      const shift = s.random * 0.0045,
        progress = clamp((u - z * shift) / (1 - shift))
      const rem = (1 - progress) ** (s.attraction / 65),
        d = rem * moving
      if (mode === 8) {
        if (u < (y / h) * 0.98 + (x / w) * 0.02) continue
      } else if (mode === 9) {
        if (u < z) {
          id = Math.floor((q * 133 + time * 22) % a.n)
          alpha *= 0.26
          x += Math.sin(Math.floor(time * 16) + Math.floor(y / 27)) * 50 * (1 - u)
        }
      } else if (mode === 10) {
        const c = clamp((u * 1.4 - x / w) * 2.5)
        alpha *= c
        y += Math.sin(c * Math.PI) * 80 * moving
      } else if (rem > 0) {
        alpha *= clamp(progress * 6) * (0.38 + 0.62 * progress)
        if (alpha < 0.003) continue
        const theta = q * 6.283,
          flow = Math.sin(time * 2 + z * 17 + y * 0.012)
        let dx = -(x + w * (0.06 + q * 0.62)) * 0.93,
          dy = (z - 0.5) * h * 1.3
        if (mode === 1 || mode === 2 || mode === 13) {
          dx = Math.cos(theta) * w * (0.35 + z)
          dy = Math.sin(theta) * h * (0.5 + z)
        }
        if (mode === 3) {
          dx = 0
          dy = -h * (0.8 + q)
        }
        if (mode === 4) {
          dx = (w * 0.5 - x) * 1.5 + Math.cos(theta) * 230
          dy = (h * 0.5 - y) * 1.5 + Math.sin(theta) * 230
        }
        if (mode === 5) dy = flow * h * 0.34
        if (mode === 6) {
          dy = flow * h * 0.71
          dx += Math.cos(theta + time * 7) * 420
        }
        if (mode === 7 || mode === 11) {
          const a = d * 7 + theta * 0.3,
            xx = x - w * 0.5,
            yy = y - h * 0.5
          dx = (xx * Math.cos(a) - yy * Math.sin(a) - xx) * 2
          dy = (xx * Math.sin(a) + yy * Math.cos(a) - yy) * 2
          if (mode === 11) {
            dy *= Math.cos(time + q)
            size *= 1 + d * Math.sin(a) * 0.75
          }
        }
        if (mode === 12) {
          dx = (x - w * 0.5) * (z * 5 - 2)
          dy = (y - h * 0.5) * (z * 5 - 2)
          size *= 0.3 + progress + 3 * q * d
        }
        dx += flow * turb * 185
        dy += Math.cos(x * 0.012 + time * 2 + q * 17) * turb * 240 + s.gravity * 0.01 * h * progress
        x += d * (dx * dc - dy * ds)
        y += d * (dy * dc + dx * ds)
        angle += d * (z - 0.5) * 4
        size *= 1 - d * 0.23
        blurX = d * dx * s.blur * 0.0004
        blurY = d * dy * s.blur * 0.0004
      }
    }
    if (s.depth && !v.still) {
      x += s.depth * (o.v - 0.5) * Math.sin(p * 6.283)
      y += s.depth * (o.v - 0.5) * 0.4 * (1 - Math.cos(p * 6.283))
    }
    x += (x - w / 2) * bass * s.bass * 0.002 + beat * s.beat * (q - 0.5)
    y += (y - h / 2) * bass * s.bass * 0.002 + beat * s.beat * (z - 0.5)
    const X = offsetX + ((x - w / 2) * cos - (y - h / 2) * sin) * zoom,
      Y = offsetY + ((y - h / 2) * cos + (x - w / 2) * sin) * zoom
    size *= zoom
    const pad = size * (a.lengths[id % a.n] + 1)
    if (X < -pad || Y < -pad || X > w + pad || Y > h + pad) continue
    alpha *= fade * cam.opacity * 0.01 * (1 + s.pulse * beat * 0.02)
    if (tint) [r, g, b] = ink
    if (s.hue) {
      const amt = treble * s.hue * 0.01
      ;[r, g, b] = [mix(r, g, amt), mix(g, b, amt), mix(b, r, amt)]
    }
    const soft = s.dof * 0.01 * Math.abs(o.v - 0.7)
    if (blurX || blurY)
      draw(X + blurX * zoom, Y + blurY * zoom, size, angle + rot, id, r, g, b, alpha * 0.24, soft)
    draw(X, Y, size, angle + rot, id, r, g, b, alpha, soft)
  }
}
