import { clamp, type Config } from "./model"
let context: AudioContext | undefined
export async function decode(url: string) {
  if (!url.startsWith("data:")) throw Error("Invalid audio")
  context ??= new AudioContext()
  return context.decodeAudioData(await (await fetch(url)).arrayBuffer())
}
export function envelope(s: Config, t: number) {
  return (
    (s.mute ? 0 : s.volume * 0.01) *
    Math.min(
      s.aIn ? clamp(t / s.aIn) : 1,
      s.aOut ? clamp((Math.min(s.duration, s.until - s.trim) - t) / s.aOut) : 1,
    )
  )
}
export function analyze(buffer: AudioBuffer) {
  const data = buffer.getChannelData(0),
    step = Math.floor(buffer.sampleRate / 60),
    levels: number[][] = []
  let lo = 0,
    prev = 0
  for (let i = 0; i < data.length; i += step) {
    let sum = 0,
      bass = 0,
      high = 0
    for (let j = i; j < Math.min(i + step, data.length); j++) {
      const v = data[j]
      lo += 0.024 * (v - lo)
      bass += lo ** 2
      high += (v - prev) ** 2
      prev = v
      sum += v * v
    }
    levels.push([
      clamp(3 * Math.sqrt(sum / step)),
      clamp(4 * Math.sqrt(bass / step)),
      clamp(12 * Math.sqrt(high / step)),
    ])
  }
  return { buffer, levels, step }
}
export type Track = ReturnType<typeof analyze>
export function levels(track: Track | undefined, s: Config, t: number) {
  if (!track || t + s.trim >= s.until) return [0, 0, 0]
  return (
    track.levels[Math.floor(((t + s.trim) * track.buffer.sampleRate) / track.step)]?.map(
      (x) => x * envelope(s, t),
    ) || [0, 0, 0]
  )
}
function play(ctx: BaseAudioContext, track: Track, s: Config, t: number, speed: number) {
  const node = ctx.createBufferSource(),
    gain = ctx.createGain()
  node.buffer = track.buffer
  node.playbackRate.value = speed
  node.connect(gain)
  gain.connect(ctx.destination)
  const end = Math.min(s.until - s.trim, s.duration),
    start = ctx.currentTime
  if (t < end) {
    gain.gain.setValueAtTime(envelope(s, t), start)
    for (let i = t + 0.025; i < end; i += 0.025)
      gain.gain.linearRampToValueAtTime(envelope(s, i), start + (i - t) / speed)
    gain.gain.linearRampToValueAtTime(envelope(s, end), start + (end - t) / speed)
    node.start(start, s.trim + t)
    node.stop(start + (end - t) / speed)
  }
  return () => {
    try {
      node.stop()
    } catch {}
    node.disconnect()
    gain.disconnect()
  }
}
export function listen(track: Track, s: Config, t: number, speed: number) {
  context!.resume()
  return play(context!, track, s, t, speed)
}
export async function mixAudio(track: Track, s: Config) {
  const ctx = new OfflineAudioContext(2, Math.ceil(48000 * s.duration), 48000)
  play(ctx, track, s, 0, 1)
  return ctx.startRendering()
}
