import {
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
  Play,
  Pause,
  Repeat2,
  ChevronDown,
  ChevronUp,
  DiamondPlus,
  Diamond,
  Video,
  Clapperboard,
  AudioLines,
} from "lucide-react"
import { Btn, useStudio, Dropdown } from "./controls"
import { clamp } from "./model"
import { camera, timing } from "./motion"
import { levels } from "./audio"
import { useState } from "react"
export const clock = (v: number) =>
  [Math.floor(v / 60), Math.floor(v % 60)].map((n) => String(n).padStart(2, "0")).join(":") +
  "." +
  String(Math.floor(v * 100 + 0.0001) % 100).padStart(2, "0")
export function Timeline({
  playing,
  play,
  rate,
  setRate,
  height,
  resize,
}: {
  playing: boolean
  play: () => void
  rate: number
  setRate: (v: number) => void
  height: number
  resize: (e: React.PointerEvent) => void
}) {
  const { s, patch, time, seek, track, open } = useStudio(),
    [collapsed, collapse] = useState(false)
  const progress = time / s.duration
  const jump = (e: React.PointerEvent) => {
    const b = e.currentTarget.getBoundingClientRect()
    seek(clamp((e.clientX - b.left) / b.width) * s.duration)
  }
  const { delay, finish, p } = timing(s, time),
    key = p * s.duration
  const marks = s.keys.length
    ? s.keys.map((k) => k.t)
    : [0, Math.min(s.duration * 0.9, finish + s.hold), s.duration]
  const keyframe = () =>
    patch({
      keys: [...s.keys.filter((k) => Math.abs(k.t - key) > 0.001), { ...camera(s, time), t: key }].sort(
        (a, b) => a.t - b.t,
      ),
    })
  const step = s.duration <= 5 ? 0.5 : s.duration <= 12 ? 1 : s.duration <= 25 ? 2 : s.duration <= 60 ? 5 : 10
  return (
    <div
      className={"timeline " + (collapsed ? "closed" : "")}
      style={{ height: collapsed ? 50 : height + (track ? 34 : 0) }}
    >
      {!collapsed && <div className="resize horiz" onPointerDown={resize} />}
      <div className="transport row">
        <div
          className="time"
          title={"Frame " + Math.round(time * s.fps) + " of " + Math.round(s.duration * s.fps)}
        >
          <b>{clock(time)}</b> <span>/</span> {clock(s.duration)}
        </div>
        <div className="group">
          <Btn title="Restart" click={() => seek(0)}>
            <SkipBack />
          </Btn>
          <Btn title="Previous frame" click={() => seek(time - 1 / s.fps)}>
            <StepBack />
          </Btn>
          <Btn cls="play" title={playing ? "Pause" : "Play"} click={play}>
            {playing ? <Pause /> : <Play />}
          </Btn>
          <Btn title="Next frame" click={() => seek(time + 1 / s.fps)}>
            <StepForward />
          </Btn>
          <Btn title="End" click={() => seek(s.duration)}>
            <SkipForward />
          </Btn>
        </div>
        <div className="group end">
          <Btn title="Loop" on={s.loop} click={() => patch({ loop: !s.loop })}>
            <Repeat2 />
          </Btn>
          <Dropdown
            label="Playback speed"
            value={rate + "×"}
            list={["0.25×", "0.5×", "1×", "1.5×", "2×"]}
            change={(x) => setRate(parseFloat(x))}
          />
          <Btn title="Toggle timeline" click={() => collapse(!collapsed)}>
            {collapsed ? <ChevronUp /> : <ChevronDown />}
          </Btn>
        </div>
      </div>
      {!collapsed && (
        <div className="tracks">
          <div className="tracklabels">
            <div className="row">
              <span>{s.fps} FPS</span>
              <Btn title="Add keyframe" click={keyframe}>
                <DiamondPlus size={15} />
              </Btn>
            </div>
            <button onClick={() => open("Animation")}>
              <Clapperboard />
              Animation
            </button>
            <button onClick={() => open("Camera")}>
              <Video />
              Camera
            </button>
            {track && (
              <button onClick={() => open("Audio")}>
                <AudioLines />
                Audio
              </button>
            )}
          </div>
          <div
            className="scrub"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              jump(e)
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) jump(e)
            }}
          >
            <div className="ruler">
              {Array.from({ length: Math.floor(s.duration / step) + 1 }, (_, i) => (
                <span key={i} style={{ left: ((i * step) / s.duration) * 100 + "%" }}>
                  {i * step}s
                </span>
              ))}
            </div>
            <div className="strip motion">
              <span>{s.anim}</span>
              {[delay, finish].map((t) => (
                <i className="marker" key={t} style={{ left: (t / s.duration) * 100 + "%" }} />
              ))}
            </div>
            <div className="strip cam">
              <i />
              {marks.map((t, i) => (
                <button
                  key={i}
                  title={"Camera · " + t.toFixed(2) + "s"}
                  style={{ left: clamp(t / s.duration, 0.012, 0.988) * 100 + "%" }}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => {
                    seek((s.reverse ? 1 - t / s.duration : t / s.duration) * s.duration)
                    open("Camera")
                  }}
                >
                  <Diamond size={11} />
                </button>
              ))}
            </div>
            {track && (
              <div className="strip waveform">
                {Array.from({ length: 250 }, (_, i) => (
                  <i
                    key={i}
                    style={{
                      height:
                        Math.max(1, levels(track, { ...s, mute: false }, (i / 250) * s.duration)[0] * 100) +
                        "%",
                    }}
                  />
                ))}
              </div>
            )}
            <div className="playhead" style={{ left: progress * 100 + "%" }} />
          </div>
        </div>
      )}
    </div>
  )
}
