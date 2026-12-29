import { useState, useEffect, useRef } from "react"
import {
  ArrowUpFromLine,
  Shuffle,
  RotateCcw,
  Dices,
  Upload,
  RotateCw,
  FlipHorizontal,
  FlipVertical,
  Brush,
  Crosshair,
  Trash2,
  Plus,
  ChevronRight,
  Sparkles,
  Pencil,
  RefreshCw,
  Download,
  Copy,
  ALargeSmall,
  AudioLines,
  LockKeyhole,
  LockKeyholeOpen,
} from "lucide-react"
import {
  Btn,
  Check,
  Range,
  Section,
  Dropdown,
  useStudio,
  chooseFile,
  images,
  ClosePanel,
  Slider,
  Modal,
  NumberBox,
} from "./controls"
import {
  defaults,
  imageUrl,
  style,
  sets,
  tone,
  mono,
  modes,
  fonts,
  animations,
  distributions,
  easing,
  units,
  ratios,
  source,
  tokens,
  loadImage,
  dataUrl,
  json,
  presets,
  type Config,
  type Patch,
} from "./model"
import { suggest } from "./vision"
import { atlas, ensureFont } from "./atlas"
import { sample } from "./sample"
import { frame, baseView, camera } from "./motion"
import { decode } from "./audio"
function Select({ k, label, list }: { k: keyof Config; label: string; list: string[] }) {
  const { s, patch } = useStudio()
  return (
    <>
      <label>{label}</label>
      <Dropdown value={String(s[k])} list={list} label={label} change={(v) => patch({ [k]: v })} />
    </>
  )
}
function Color({ k, label }: { k: "ink" | "bg" | "low" | "mid"; label: string }) {
  const { s, patch } = useStudio()
  return (
    <div className="row color">
      <span>{label}</span>
      <label>
        <input
          aria-label={label}
          type="color"
          value={s[k]}
          onChange={(e) => patch({ [k]: e.target.value })}
        />
        <input
          aria-label={label + " hex"}
          key={s[k]}
          defaultValue={s[k].toUpperCase()}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur()
          }}
          onBlur={(e) => {
            const val = e.target.value
            if (/^#[a-fA-F0-9]{6}$/.test(val)) patch({ [k]: val })
            else e.target.value = s[k]
          }}
        />
      </label>
    </div>
  )
}
function Characters() {
  const { s, patch } = useStudio()
  const input = useRef<HTMLTextAreaElement>(null)
  return (
    <Section>
      <label>Character source</label>
      <Dropdown
        label="Character source"
        value={s.set}
        list={Object.keys(sets)}
        icon={<span className="sample">{s.set === "Numbers" ? "123" : "Aa"}</span>}
        change={(v) => patch(source(v))}
      />
      <div className="setbox">
        <textarea
          ref={input}
          rows={s.text.length > 16 || s.text.includes("\n") ? 3 : 1}
          aria-label="Character set"
          dir="auto"
          style={{
            fontFamily: '"' + s.font + '",monospace',
            letterSpacing: s.unit === units[0] && s.text.length <= 10 ? "0.27em" : "normal",
          }}
          value={s.text}
          onChange={(e) =>
            patch({
              text: e.target.value,
              set: s.unit === units[0] ? "Custom Characters" : s.set,
              weights: {},
            })
          }
        />
        <Btn
          title="Edit character set"
          click={() => {
            input.current?.focus()
            input.current?.select()
          }}
        >
          <Pencil size={14} />
        </Btn>
      </div>
      {Object.keys(sets).indexOf(s.set) >= 12 && <Select k="unit" label="Text rendering" list={units} />}
    </Section>
  )
}
function Typography({ compact = false }: { compact?: boolean }) {
  const { s, patch, notice, open } = useStudio()
  const upload = () =>
    chooseFile(".ttf,.otf,.woff2", async (f) => {
      try {
        const url = await dataUrl(f)
        await ensureFont(url)
        patch({ customFont: url, customName: f.name, font: f.name })
      } catch {
        notice("Unable to load this font.")
      }
    })
  return (
    <Section
      title={compact ? "Typography" : undefined}
      action={
        compact ? (
          <Btn title="More typography settings" cls="mini" click={() => open("Typography")}>
            <ChevronRight size={16} />
          </Btn>
        ) : undefined
      }
    >
      <label>Font family</label>
      <Dropdown
        label="Font family"
        icon={<ALargeSmall size={17} />}
        value={s.font}
        list={s.customFont ? [...fonts, s.customName] : fonts}
        change={(font) => patch({ font })}
      />
      {!compact && (
        <button className="wide" onClick={upload}>
          <Upload />
          Upload font
        </button>
      )}
      <Range k="size" label="Font size" min={3} max={32} unit="px" step={0.5} />
      <Range k="weight" label="Font weight" min={400} max={900} unit="" step={100} />
      {!compact && (
        <>
          <Range k="min" label="Minimum size" min={1} max={s.max} unit="px" />
          <Range k="max" label="Maximum size" min={s.min} max={80} unit="px" />
          <Range k="variation" label="Size variation" />
          <Range k="letter" label="Letter spacing" min={-20} max={50} />
          <Range k="word" label="Word spacing" min={-20} />
          <Range k="line" label="Line height" min={40} max={200} />
          <Range k="opacity" label="Opacity" />
        </>
      )}
      <Check k="smart" label="Adaptive weight" />
    </Section>
  )
}
function CharacterPanel() {
  const { s, patch, open } = useStudio()
  return (
    <>
      <Characters />
      <Typography compact />
      <Section
        title="Distribution"
        action={
          <Btn title="More distribution settings" cls="mini" click={() => open("Distribution")}>
            <ChevronRight size={16} />
          </Btn>
        }
      >
        <Range k="density" label="Density" min={10} max={125} />
        <Range k="spacing" label="Spacing" min={-50} max={100} />
        <Range k="variation" label="Size variation" />
      </Section>
      <Section
        title="Color"
        action={
          <Btn title="More color settings" cls="mini" click={() => open("Colors")}>
            <ChevronRight size={16} />
          </Btn>
        }
      >
        <Color k="ink" label="Characters" />
        <Color k="bg" label="Background" />
      </Section>
      <Section title="Frequency">
        <Select k="unit" label="Text rendering" list={units} />
        <p>Set relative probabilities. Zero excludes a glyph.</p>
        {tokens(s)
          .slice(0, 512)
          .map((v) => (
            <div className="row" key={v}>
              <span dir="auto">{v}</span>
              <NumberBox
                value={Number(s.weights[v] ?? 1) || 0}
                min={0}
                max={100}
                step={0.1}
                label={v}
                change={(val) => patch({ weights: { ...s.weights, [v]: val } })}
              />
            </div>
          ))}
      </Section>
    </>
  )
}
function ImagePanel() {
  const { s, patch, tool, setTool, upload, notice } = useStudio()
  const reset = {
    angle: 0,
    flipX: false,
    flipY: false,
    crop: 1,
    aspect: "Original",
    offsetX: 0,
    offsetY: 0,
    marks: [],
  }
  return (
    <>
      <Section>
        <button className="imageDrop" onClick={() => chooseFile(images, upload)}>
          <img src={imageUrl(s.src)} />
          <span>
            <Upload />
            Upload image
          </span>
        </button>
        <p>Drop or paste a JPG, PNG, WebP or AVIF.</p>
        <button
          className="wide"
          onClick={async () => {
            notice("Analyzing image locally…")
            patch(await suggest(await loadImage(s.src)))
            notice("Applied image and motion recommendations")
          }}
        >
          <Sparkles />
          Smart auto
        </button>
        <Check k="auto" label="Optimize contrast" />
      </Section>
      <Section
        title="Transform"
        action={
          <Btn title="Fit original" cls="small" click={() => patch(reset)}>
            Fit original
          </Btn>
        }
      >
        <Select k="aspect" label="Crop ratio" list={ratios} />
        <div className="row buttons">
          {[
            ["Rotate left", <RotateCcw />, { angle: (s.angle + 270) % 360 }],
            ["Rotate right", <RotateCw />, { angle: (s.angle + 90) % 360 }],
            ["Flip horizontally", <FlipHorizontal />, { flipX: !s.flipX }],
            ["Flip vertically", <FlipVertical />, { flipY: !s.flipY }],
          ].map(([label, icon, v]) => (
            <Btn key={String(label)} title={String(label)} click={() => patch(v as Patch)}>
              {icon as React.ReactNode}
            </Btn>
          ))}
        </div>
        <Range k="crop" label="Crop zoom" min={1} max={6} step={0.05} unit="×" />
        <Range k="offsetX" label="Position X" min={-100} />
        <Range k="offsetY" label="Position Y" min={-100} />
      </Section>
      <Section title="Isolation">
        <Select k="cut" label="Background" list={["None", "Remove edge background", "Isolate portrait"]} />
        {s.cut === "Remove edge background" && <Range k="tolerance" label="Tolerance" />}
      </Section>
      <Section title="Selective detail">
        <div className="row buttons">
          {["Add detail", "Reduce detail"].map((k) => (
            <Btn key={k} on={tool === k} title={k} click={() => setTool(tool === k ? "Select" : k)}>
              <Brush />
              {k}
            </Btn>
          ))}
        </div>
        <p>Paint on the artwork to adjust local density.</p>
        <button className="wide" onClick={() => patch({ marks: [] })}>
          Clear strokes
        </button>
      </Section>
    </>
  )
}
function Distribution() {
  const { s, patch } = useStudio()
  return (
    <>
      <Section>
        <Select k="distribution" label="Algorithm" list={distributions} />
        <Range k="density" label="Density" min={10} max={125} />
        <Range k="spacing" label="Spacing" min={-50} />
        <Range k="overlap" label="Overlap" max={65} />
        <Range k="jitter" label="Position randomness" />
        <Range k="rotate" label="Rotation randomness" max={180} unit="°" />
        <Range k="direction" label="Rotation direction" min={-180} max={180} unit="°" />
      </Section>
      <Section title="Image detail">
        <Range k="detail" label="Detail preservation" />
        <Range k="edge" label="Edge enhancement" />
        <div className="row">
          Random seed
          <NumberBox min={0} max={999999} value={s.seed} label="Seed" change={(seed) => patch({ seed })} />
          <Btn title="Random seed" click={() => patch({ seed: Math.floor(Math.random() * 999999) })}>
            <Dices />
          </Btn>
        </div>
      </Section>
    </>
  )
}
function Colors() {
  const { s, patch } = useStudio()
  return (
    <>
      <Section>
        <Select k="mode" label="Rendering mode" list={modes} />
        {s.mode === "Monochrome" && (
          <>
            <label>Palette</label>
            <Dropdown
              label="Palette"
              list={Object.keys(mono)}
              value={s.tone}
              change={(t) => patch(tone(t))}
            />
          </>
        )}
        {["Duotone", "Custom Gradient", "Tri-Tone"].includes(s.mode) && <Color k="low" label="Shadows" />}
        {["Custom Gradient", "Tri-Tone"].includes(s.mode) && <Color k="mid" label="Midtones" />}
        {["Monochrome", "Duotone", "Custom Gradient", "Tri-Tone"].includes(s.mode) && (
          <Color k="ink" label="Characters" />
        )}
        {s.mode === "Custom Color Palette" && (
          <>
            <label>Hex colors separated by spaces</label>
            <textarea value={s.palette} onChange={(e) => patch({ palette: e.target.value })} />
          </>
        )}
        <Color k="bg" label="Background" />
        <Check k="transparent" label="Transparent background" />
        <Check k="invert" label="Invert luminance" />
      </Section>
      <Section title="Adjustments">
        <Range k="brightness" label="Brightness" min={-100} />
        <Range k="contrast" label="Contrast" min={-100} />
        <Range k="saturation" label="Saturation" max={200} />
        <Range k="temperature" label="Temperature" min={-100} />
        <Range k="exposure" label="Exposure" min={-3} max={3} step={0.1} unit=" EV" />
        <Range k="gamma" label="Gamma" min={0.1} max={3} step={0.1} unit="" />
        <Range k="black" label="Black point" max={s.white - 1} />
        <Range k="white" label="White point" min={s.black + 1} />
        <Range k="highlights" label="Highlights" min={-100} />
        <Range k="shadows" label="Shadow depth" min={-100} />
      </Section>
    </>
  )
}
function AnimationPanel() {
  const { s, patch, notice } = useStudio()
  return (
    <>
      <Section>
        <Select k="anim" label="Motion preset" list={animations} />
        {s.anim === animations[15] && (
          <>
            <button
              className="wide"
              onClick={() =>
                chooseFile(images, async (f) => {
                  try {
                    const src = await dataUrl(f)
                    await loadImage(src)
                    patch({ targets: [...s.targets, src] })
                  } catch {
                    notice("Invalid image")
                  }
                })
              }
            >
              <Plus />
              Add morph image
            </button>
            {s.targets.map((v, i) => (
              <div className="row" key={i}>
                <img src={v} width={62} />
                <Btn
                  title="Remove image"
                  click={() => patch({ targets: s.targets.filter((_, j) => j !== i) })}
                >
                  <Trash2 />
                </Btn>
              </div>
            ))}
          </>
        )}
        <Slider
          label="Duration"
          value={s.duration}
          min={1}
          max={120}
          step={0.5}
          unit="s"
          change={(duration) =>
            patch({ duration, keys: s.keys.map((k) => ({ ...k, t: (k.t * duration) / s.duration })) })
          }
        />
        <label>Frame rate</label>
        <Dropdown
          label="Frame rate"
          value={s.fps + " fps"}
          list={[24, 25, 30, 50, 60].map((n) => n + " fps")}
          change={(v) => patch({ fps: parseInt(v) })}
        />
        <Check k="reverse" label="Reverse" />
        <Check k="loop" label="Loop playback" />
        <Check k="seamless" label="Seamless ping-pong" />
      </Section>
      <Section title="Particles">
        <Range k="speed" label="Particle speed" min={0.2} max={4} unit="×" step={0.1} />
        <Range k="movement" label="Movement" max={200} />
        <Range k="from" label="Direction" min={-180} max={180} unit="°" />
        <Range k="turbulence" label="Turbulence" />
        <Range k="gravity" label="Gravity" min={-100} />
        <Range k="attraction" label="Attraction strength" min={10} max={200} />
        <Range k="random" label="Timing randomness" />
        <Range k="blur" label="Motion blur" />
      </Section>
      <Section title="Timing">
        <Range k="delay" label="Formation delay" max={s.duration / 4} step={0.1} unit="s" />
        <Range k="hold" label="Hold duration" max={s.duration} step={0.1} unit="s" />
        <Range k="fadeIn" label="Fade in" max={s.duration} step={0.1} unit="s" />
        <Range k="fadeOut" label="Fade out" max={s.duration} step={0.1} unit="s" />
      </Section>
    </>
  )
}
function Camera() {
  const { s, patch, time, tool, setTool, seek } = useStudio()
  const [draft, set] = useState(camera(s, time))
  useEffect(() => set(camera(s, time)), [time, s])
  const t = timedKey(s, time)
  return (
    <>
      <Section>
        <Btn
          title="Pick focal point"
          cls="wide"
          on={tool === "Focus"}
          click={() => setTool(tool === "Focus" ? "Select" : "Focus")}
        >
          <Crosshair />
          Pick focal point
        </Btn>
        <Range k="fx" label="Focus X" />
        <Range k="fy" label="Focus Y" />
        <Range k="zoom" label="Start zoom" min={0.5} max={8} unit="×" step={0.1} />
        <Range k="endZoom" label="End zoom" min={1} max={40} unit="×" step={0.5} />
        <Range k="panX" label="Camera pan X" min={-100} />
        <Range k="panY" label="Camera pan Y" min={-100} />
        <Range k="roll" label="Camera rotation" min={-180} max={180} unit="°" />
        <Range k="dof" label="Depth of field" />
        <Select k="ease" label="Easing" list={easing} />
        {s.ease === "Custom Bezier" &&
          s.bezier.map((v, i) => (
            <Slider
              key={i}
              label={["X1", "Y1", "X2", "Y2"][i]}
              max={1}
              unit=""
              value={v}
              step={0.01}
              change={(u) => patch({ bezier: s.bezier.map((b, j) => (j === i ? u : b)) })}
            />
          ))}
      </Section>
      <Section title={"Keyframe · " + t.toFixed(2) + "s"}>
        <p>Set values, then add or replace a key at the playhead.</p>
        {(["zoom", "panX", "panY", "roll", "movement", "opacity"] as const).map((k, i) => (
          <Slider
            key={k}
            label={["Zoom", "Pan X", "Pan Y", "Rotation", "Movement", "Opacity"][i]}
            value={draft[k]}
            min={[0.1, -100, -100, -180, 0, 0][i]}
            max={[40, 100, 100, 180, 200, 100][i]}
            step={i ? 1 : 0.1}
            unit={i ? "" : "×"}
            change={(v) => set({ ...draft, [k]: v })}
          />
        ))}
        <div className="row">
          Monochrome ink
          <input type="color" value={draft.ink} onChange={(e) => set({ ...draft, ink: e.target.value })} />
        </div>
        <button
          className="wide"
          onClick={() =>
            patch({
              keys: [...s.keys.filter((k) => Math.abs(k.t - t) > 0.001), { ...draft, t }].sort(
                (a, b) => a.t - b.t,
              ),
            })
          }
        >
          <Plus />
          Set keyframe
        </button>
        {s.keys.map((k) => (
          <div key={k.t} className="row">
            <button onClick={() => seek(k.t)}>
              {k.t.toFixed(2)}s · {k.zoom.toFixed(1)}×
            </button>
            <Btn title="Delete keyframe" click={() => patch({ keys: s.keys.filter((v) => v !== k) })}>
              <Trash2 />
            </Btn>
          </div>
        ))}
      </Section>
    </>
  )
}
function timedKey(s: Config, time: number) {
  const v = s.reverse ? s.duration - time : time
  return s.seamless ? s.duration - Math.abs(v * 2 - s.duration) : v
}
function AudioPanel() {
  const { s, patch, track, notice } = useStudio()
  return (
    <>
      <Section>
        <button
          className="wide"
          onClick={() =>
            chooseFile("audio/*", async (file) => {
              try {
                const audio = await dataUrl(file),
                  buffer = await decode(audio)
                patch({ audio, audioName: file.name, trim: 0, until: buffer.duration })
              } catch {
                notice("This audio format cannot be decoded here.")
              }
            })
          }
        >
          <AudioLines />
          Upload audio
        </button>
        <p>{s.audioName || "MP3, WAV, M4A or OGG · processed locally"}</p>
        {track && (
          <>
            <Check k="mute" label="Mute" />
            <Range k="volume" label="Volume" />
            <Range k="trim" label="Trim start" max={s.until - 0.01} step={0.01} unit="s" />
            <Range
              k="until"
              label="Trim end"
              min={s.trim + 0.01}
              max={track.buffer.duration}
              step={0.01}
              unit="s"
            />
            <Range k="aIn" label="Fade in" max={s.duration} step={0.1} unit="s" />
            <Range k="aOut" label="Fade out" max={s.duration} step={0.1} unit="s" />
            <button className="wide" onClick={() => patch({ audio: "", audioName: "" })}>
              Remove audio
            </button>
          </>
        )}
      </Section>
      {track && (
        <Section title="Audio reactivity">
          <Range k="beat" label="Beat movement" />
          <Range k="pulse" label="Brightness" />
          <Range k="bass" label="Bass expansion" />
          <Range k="hue" label="Frequency color" />
          <Range k="sync" label="Formation" />
          <Range k="shake" label="Camera pulse" />
        </Section>
      )}
    </>
  )
}

function Thumb({ settings }: { settings: Patch }) {
  const ref = useRef<HTMLCanvasElement>(null),
    { scene } = useStudio()
  useEffect(() => {
    const c = ref.current
    if (!c || !scene) return
    let done = false
    const id = setTimeout(async () => {
      const s = { ...defaults, ...settings },
        pic = scene.pic
      try {
        const a = await atlas(s)
        if (done) return
        const pts = sample(pic, a, { ...s, size: s.size * 2.2, min: s.min * 2, max: s.max * 2 })
        const g = c.getContext("2d")!
        g.fillStyle = s.bg
        g.fillRect(0, 0, c.width, c.height)
        g.textAlign = "center"
        const k = Math.max(c.width / pic.w, c.height / pic.h)
        frame(
          { pic, a, points: pts, others: [] },
          s,
          0,
          { ...baseView, still: true },
          (x, y, size, _angle, id, r, b1, b, alpha) => {
            const item = a.items[id]
            g.fillStyle = "rgba(" + [r * 255, b1 * 255, b * 255, Math.min(1, alpha * 1.5)] + ")"
            g.font = a.font(item.weight, Math.max(1, size * k))
            g.fillText(item.text, (x - pic.w / 2) * k + c.width / 2, (y - pic.h / 2) * k + c.height / 2)
          },
        )
      } catch {}
    }, 50)
    return () => {
      done = true
      clearTimeout(id)
    }
  }, [scene?.pic, settings])
  return <canvas ref={ref} width="240" height="152" />
}
function Presets() {
  const { s, patch, notice, seek } = useStudio()
  const [saved, save] = useState<Record<string, Patch>>(() => {
    try {
      return JSON.parse(localStorage.getItem("glyph-styles") || "{}")
    } catch {
      return {}
    }
  })
  const [locks, lock] = useState<string[]>([]),
    [editing, edit] = useState(""),
    [name, setName] = useState("")
  function store(obj: Record<string, Patch>) {
    try {
      localStorage.setItem("glyph-styles", JSON.stringify(obj))
      save(obj)
    } catch {
      notice("Browser storage is full.")
    }
  }
  const all = { ...presets, ...saved }
  function keep(n: string, p: Patch) {
    if (!n.trim() || Object.hasOwn(all, n)) {
      notice("Choose a unique preset name.")
      return
    }
    const next = { ...saved, [n]: p }
    if (editing && editing !== "new") delete next[editing]
    store(next)
    edit("")
  }
  function randomize() {
    const n = (max: number) => Math.floor(Math.random() * max)
    const patch1: Patch = {
      ...tone(Object.keys(mono)[n(10)]),
      ...source(Object.keys(sets)[n(12)]),
      distribution: distributions[n(7)],
      font: fonts[n(7)],
      size: 7 + n(8),
      density: 70 + n(35),
      seed: n(99999),
      rotate: n(30),
      anim: animations[n(14)],
    }
    for (const k of locks) for (const field of k.split(",")) delete patch1[field as keyof Config]
    patch(patch1)
  }
  return (
    <>
      <Section>
        <div className="row buttons">
          <button onClick={randomize}>
            <Shuffle />
            Randomize
          </button>
          <button
            onClick={() => {
              edit("new")
              setName("")
            }}
          >
            <Plus />
            Save preset
          </button>
        </div>
        <details>
          <summary>Lock during randomization</summary>
          {Object.entries({
            Characters: "text,set,unit,weights",
            Typography: "font,size",
            Colors: "tone,mode,bg,ink",
            Distribution: "distribution,density,seed,rotate",
            Motion: "anim",
          }).map(([label, k]) => (
            <button
              key={k}
              onClick={() => lock(locks.includes(k) ? locks.filter((v) => v !== k) : [...locks, k])}
            >
              {locks.includes(k) ? <LockKeyhole /> : <LockKeyholeOpen />}
              {label}
            </button>
          ))}
        </details>
        <button
          className="wide"
          onClick={() =>
            chooseFile(".json", async (f) => {
              try {
                const obj = JSON.parse(await f.text())
                if (obj.kind !== "Glyph style") throw Error()
                keep(obj.name, style(validate(obj.settings)))
              } catch {
                notice("Invalid Glyph Studio preset")
              }
            })
          }
        >
          <ArrowUpFromLine />
          Import preset
        </button>
        {editing && (
          <Modal title={editing === "new" ? "Save preset" : "Rename preset"} close={() => edit("")}>
            <input
              autoFocus
              value={name}
              placeholder="Preset name"
              onChange={(e) => setName(e.target.value)}
            />
            <button
              className="wide primary"
              onClick={() => keep(name, editing === "new" ? style(s) : saved[editing])}
            >
              Save
            </button>
          </Modal>
        )}
      </Section>
      <Section title="Style library">
        <div className="library">
          {Object.entries(all).map(([n, obj]) => (
            <div key={n}>
              <button
                className="thumb"
                onClick={() => {
                  patch({ ...style(defaults), ...obj })
                  seek(Math.min(obj.duration ?? defaults.duration, 4.5))
                  notice(n + " applied")
                }}
              >
                <Thumb settings={obj} />
                {n}
              </button>
              <div className="row">
                <Btn
                  title="Duplicate preset"
                  click={() => {
                    let label = n + " copy"
                    while (Object.hasOwn(all, label)) label += " copy"
                    keep(label, obj)
                  }}
                >
                  <Copy />
                </Btn>
                <Btn
                  title="Export preset"
                  click={() => json({ kind: "Glyph style", name: n, settings: obj }, n)}
                >
                  <Download />
                </Btn>
                {Object.hasOwn(saved, n) && (
                  <>
                    <Btn
                      title="Rename preset"
                      click={() => {
                        edit(n)
                        setName(n)
                      }}
                    >
                      <Pencil />
                    </Btn>
                    <Btn
                      title="Delete preset"
                      click={() => {
                        const next = { ...saved }
                        delete next[n]
                        store(next)
                      }}
                    >
                      <Trash2 />
                    </Btn>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </Section>
    </>
  )
}
export function validate(input: Patch) {
  if (!input || typeof input !== "object") throw Error("Invalid file")
  const out = { ...defaults }
  for (const k of Object.keys(defaults) as (keyof Config)[]) {
    const x = input[k]
    if (x === undefined) continue
    if (typeof x !== typeof defaults[k] || x === null || Array.isArray(x) !== Array.isArray(defaults[k]))
      throw Error("Invalid setting")
    Object.assign(out, { [k]: x })
  }
  if (
    out.duration < 1 ||
    out.duration > 120 ||
    out.density < 1 ||
    out.line < 1 ||
    out.size < 1 ||
    out.fps < 1 ||
    out.fps > 60 ||
    out.targets.some((t) => !t.startsWith("data:image/")) ||
    (!out.src.startsWith("data:image/") && out.src !== defaults.src)
  )
    throw Error("Invalid media or dimensions")
  const hex = (x: string) => /^#[0-9a-f]{6}$/i.test(x)
  if (
    ![out.ink, out.bg, out.low, out.mid].every(hex) ||
    Object.values(out).some((v) => typeof v === "number" && !Number.isFinite(v))
  )
    throw Error("Invalid color or number")
  if (
    out.marks.some((m) => ![m.x, m.y, m.r, m.v].every(Number.isFinite) || m.r <= 0 || m.r > 1) ||
    out.keys.some(
      (k) =>
        !hex(k.ink) || ![k.t, k.zoom, k.roll, k.panX, k.panY, k.opacity, k.movement].every(Number.isFinite),
    )
  )
    throw Error("Invalid strokes or keys")
  if (
    out.bezier.length !== 4 ||
    out.bezier.some((v) => !Number.isFinite(v)) ||
    out.gamma <= 0 ||
    out.overlap > 90 ||
    out.line > 500 ||
    out.spacing > 500 ||
    out.size > 300 ||
    out.density > 200 ||
    out.crop < 0.1 ||
    !ratios.includes(out.aspect) ||
    !animations.includes(out.anim) ||
    !distributions.includes(out.distribution) ||
    !modes.includes(out.mode)
  )
    throw Error("Unsupported settings")
  return out
}
const resetGroups: Record<string, string> = {
  Image: "angle flipX flipY crop offsetX offsetY aspect cut tolerance marks auto",
  Characters: "set text unit weights font size weight density spacing variation smart ink bg",
  Typography: "font weight size min max variation smart opacity letter word line",
  Distribution: "density spacing overlap jitter rotate direction detail edge seed distribution",
  Colors:
    "mode tone bg ink low mid palette transparent invert brightness contrast saturation temperature exposure gamma black white shadows highlights",
  Effects: "glow bloom vignette grain depth",
  Animation:
    "anim loop fps duration reverse seamless speed movement from turbulence gravity attraction random blur delay hold fadeIn fadeOut",
  Camera: "fx fy zoom endZoom panX panY roll dof ease bezier keys",
  Audio: "mute volume trim aIn aOut beat pulse bass hue sync shake",
}
export function Inspector() {
  const { panel, patch, track } = useStudio()
  function reset() {
    const values =
      panel === "Presets"
        ? style(defaults)
        : Object.fromEntries(resetGroups[panel].split(" ").map((k) => [k, defaults[k as keyof Config]]))
    if (panel === "Audio") values.until = track?.buffer.duration || 0
    patch(values)
  }
  return (
    <>
      <div className="panelhead row">
        <h2>{panel}</h2>
        <Btn title={"Reset " + panel} click={reset}>
          <RefreshCw size={15} />
        </Btn>
        <ClosePanel />
      </div>
      <div className="scroll" key={panel}>
        {panel === "Characters" ? (
          <CharacterPanel />
        ) : panel === "Image" ? (
          <ImagePanel />
        ) : panel === "Typography" ? (
          <Typography />
        ) : panel === "Distribution" ? (
          <Distribution />
        ) : panel === "Colors" ? (
          <Colors />
        ) : panel === "Effects" ? (
          <Section title="Finishing">
            <Range k="glow" label="Glow" />
            <Range k="bloom" label="Bloom" />
            <Range k="vignette" label="Vignette" />
            <Range k="grain" label="Film grain" />
            <Range k="depth" label="3D parallax" />
          </Section>
        ) : panel === "Animation" ? (
          <AnimationPanel />
        ) : panel === "Camera" ? (
          <Camera />
        ) : panel === "Audio" ? (
          <AudioPanel />
        ) : (
          <Presets />
        )}
      </div>
    </>
  )
}
