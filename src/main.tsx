import { useState, useRef, useEffect, type CSSProperties } from "react"
import { createRoot } from "react-dom/client"
import { get, set } from "idb-keyval"
import {
  Image as ImageIcon,
  CaseSensitive,
  Type,
  Blend,
  Palette,
  Sparkles,
  Clapperboard,
  Video,
  AudioLines,
  LayoutGrid,
  FilePlus2,
  FolderOpen,
  Save,
  Undo2,
  Redo2,
  Play,
  ArrowUpRight,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  Upload,
  CircleHelp,
  Scan,
  Activity,
  Hash,
  Download,
  Plus,
  Folder,
  FileText,
} from "lucide-react"
import { loadImage, defaults, dataUrl, json, clamp, type Patch, type Config } from "./model"
import { Ctx, Btn, chooseFile, images, Modal } from "./controls"
import { Inspector, validate } from "./panels"
import { Timeline } from "./timeline"
import { Workspace } from "./workspace"
import { prepare, suggest, type Picture } from "./vision"
import { atlas, type Atlas } from "./atlas"
import { sampleAsync } from "./sampler"
import type { Scene } from "./motion"
import { listen, decode, analyze, type Track } from "./audio"
import ExportDialog from "./Export"
import "./style.css"
const panels = [
  ["Image", ImageIcon],
  ["Characters", CaseSensitive],
  ["Typography", Type],
  ["Distribution", Blend],
  ["Colors", Palette],
  ["Effects", Sparkles],
  ["Animation", Clapperboard],
  ["Camera", Video],
  ["Audio", AudioLines],
  ["Presets", LayoutGrid],
] as const
function App() {
  const fresh = useRef(true)
  const [s, update] = useState(defaults),
    [scene, show] = useState<Scene>(),
    [panel, open] = useState(innerWidth <= 850 ? "" : "Characters"),
    [tool, setTool] = useState("Select"),
    [time, setTime] = useState(4.5),
    [playing, run] = useState(false),
    [rate, setRate] = useState(1),
    [preview, previewing] = useState(false),
    [message, say] = useState(""),
    [modal, dialog] = useState(""),
    [perf, stats] = useState(""),
    [track, setTrack] = useState<Track>(),
    [busy, loading] = useState(true),
    [error, fail] = useState(""),
    [drag, drop] = useState(false)
  const [right, resizeRight] = useState(302),
    [left, resizeLeft] = useState(94),
    [height, resizeBottom] = useState(innerHeight < 760 ? 154 : 178),
    [mini, fold] = useState(false),
    [name, rename] = useState(s.name),
    [saved, store] = useState<string[]>([])
  const toast = useRef(0),
    current = useRef(s),
    clock = useRef(time),
    history = useRef<{ past: Config[]; future: Config[]; last: number; keys: string }>({
      past: [],
      future: [],
      last: 0,
      keys: "",
    }).current
  function notice(m: string) {
    say(m)
    clearTimeout(toast.current)
    toast.current = window.setTimeout(() => say(""), 3200)
  }
  function seek(t: number) {
    fresh.current = false
    run(false)
    setTime((clock.current = clamp(t, 0, current.current.duration)))
  }
  function change(next: Config) {
    current.current = next
    update(next)
    if (clock.current > next.duration) seek(next.duration)
  }
  function patch(p: Patch) {
    const t = performance.now(),
      keys = Object.keys(p).join()
    if (keys !== history.keys || t - history.last > 380 || history.future.length) {
      history.past.push(current.current)
      if (history.past.length > 50) history.past.shift()
    }
    history.last = t
    history.keys = keys
    history.future = []
    const next = { ...current.current, ...p }
    if (p.duration !== undefined && !p.keys)
      next.keys = next.keys.map((k) => ({ ...k, t: (k.t * next.duration) / current.current.duration }))
    change(next)
  }
  function undo(redo = false) {
    const from = redo ? history.future : history.past,
      to = redo ? history.past : history.future
    const obj = from.pop()
    if (obj) {
      to.push(current.current)
      history.keys = ""
      change(obj)
    }
  }
  function play() {
    if (!playing && (time >= s.duration || fresh.current)) setTime((clock.current = 0))
    fresh.current = false
    run(!playing)
  }
  async function upload(f: File) {
    try {
      const src = await dataUrl(f),
        img = await loadImage(src)
      const base = {
        ...defaults,
        src,
        sourceName: f.name,
        name: f.name.replace(/\.[^.]*$/, ""),
        fx: 50,
        fy: 50,
      }
      patch(base)
      seek(4.5)
      fresh.current = true
      dialog("")
      setTool("Select")
      notice("Image loaded")
      const { fx, fy } = await suggest(img)
      if (current.current.src === src && current.current.fx === 50 && current.current.fy === 50)
        change({ ...current.current, fx, fy })
    } catch {
      notice("Unable to open this image. Try JPG, PNG, WebP or AVIF.")
    }
  }
  const atlasKey = JSON.stringify([
    s.font,
    s.customName,
    s.weight,
    s.letter,
    s.word,
    s.unit,
    s.text,
    s.weights,
    s.smart,
  ])
  const picKey = JSON.stringify([
    s.angle,
    s.flipX,
    s.flipY,
    s.crop,
    s.offsetX,
    s.offsetY,
    s.aspect,
    s.auto,
    s.cut,
    s.tolerance,
  ])
  const renderKey = JSON.stringify([
    s.size,
    s.min,
    s.max,
    s.density,
    s.spacing,
    s.line,
    s.variation,
    s.jitter,
    s.rotate,
    s.direction,
    s.overlap,
    s.edge,
    s.detail,
    s.seed,
    s.distribution,
    s.mode,
    s.ink,
    s.bg,
    s.mid,
    s.low,
    s.palette,
    s.brightness,
    s.contrast,
    s.saturation,
    s.exposure,
    s.gamma,
    s.black,
    s.white,
    s.highlights,
    s.shadows,
    s.temperature,
    s.invert,
    s.vignette,
    s.grain,
    s.marks,
  ])
  const cache = useRef<{ a?: Atlas; ak?: string; font?: string; pic?: Picture; pk?: string; src?: string }>(
    {},
  )
  useEffect(() => {
    let done = false
    loading(true)
    fail("")
    const id = requestAnimationFrame(async () => {
      try {
        const c = cache.current
        const [a, pic] = await Promise.all([
          c.a && c.ak === atlasKey && c.font === s.customFont ? c.a : atlas(s),
          c.pic && c.pk === picKey && c.src === s.src ? c.pic : loadImage(s.src).then((i) => prepare(i, s)),
        ])
        if (done) return
        cache.current = { a, pic, ak: atlasKey, pk: picKey, src: s.src, font: s.customFont }
        const points = await sampleAsync(pic, a, s),
          others = []
        if (done) return
        if (s.anim === "Morph Between Images")
          for (const src of s.targets) {
            const target = await prepare(await loadImage(src), s, pic.w / pic.h)
            if (done) return
            others.push(await sampleAsync(target, a, s))
            if (done) return
          }
        if (!done) show({ a, pic, points, others })
      } catch (e) {
        if (!done) fail((e as Error).message)
      } finally {
        if (!done) loading(false)
      }
    })
    return () => {
      done = true
      cancelAnimationFrame(id)
    }
  }, [atlasKey, picKey, s.customFont, s.src, renderKey, s.anim === "Morph Between Images", s.targets])
  useEffect(() => {
    let done = false
    setTrack(undefined)
    if (s.audio)
      decode(s.audio)
        .then((b) => {
          if (!done) setTrack(analyze(b))
        })
        .catch(() => notice("Audio unavailable"))
    return () => {
      done = true
    }
  }, [s.audio])
  useEffect(() => {
    if (!playing) return
    let last = performance.now(),
      id = 0,
      stop = track ? listen(track, s, clock.current, rate) : undefined
    function tick(now: number) {
      const elapsed = (now - last) / 1000
      if (elapsed >= 0.94 / s.fps) {
        let t = clock.current + elapsed * rate
        last = now
        if (t >= s.duration) {
          if (!s.loop) {
            seek(s.duration)
            return
          }
          t %= s.duration
          stop?.()
          if (track) stop = listen(track, s, t, rate)
        }
        setTime((clock.current = t))
      }
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => {
      stop?.()
      cancelAnimationFrame(id)
    }
  }, [playing, s, rate, track])
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      const f = e.clipboardData?.files[0]
      if (f?.type.startsWith("image/")) upload(f)
    }
    const key = (e: KeyboardEvent) => {
      if (/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) return
      if (e.key === "Escape") {
        previewing(false)
        setTool("Select")
        run(false)
        return
      }
      if (modal) return
      if (e.ctrlKey || e.metaKey) {
        if (["z", "s", "o", "y"].includes(e.key)) {
          e.preventDefault()
          if (e.key === "s") saveProject()
          else if (e.key === "o") openProject()
          else undo(e.shiftKey || e.key === "y")
        }
      } else if (e.code === "Space") {
        e.preventDefault()
        play()
      } else if (e.key === "ArrowRight" || e.key === "ArrowLeft")
        seek(time + (e.key === "ArrowRight" ? 1 : -1) / s.fps)
    }
    window.addEventListener("paste", paste)
    window.addEventListener("keydown", key)
    return () => {
      window.removeEventListener("paste", paste)
      window.removeEventListener("keydown", key)
    }
  })
  function resize(
    e: React.PointerEvent,
    apply: (v: number) => void,
    x: number,
    y: number,
    min: number,
    max: number,
  ) {
    const a = e.clientX,
      b = e.clientY
    const move = (event: PointerEvent) =>
      apply(clamp(x ? x + (event.clientX - a) * (x === right ? -1 : 1) : y + b - event.clientY, min, max))
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", () => window.removeEventListener("pointermove", move), {
      once: true,
    })
  }
  async function saveProject() {
    json({ kind: "Glyph Studio", version: 1, project: s }, s.name + ".glyph")
    dialog("")
    try {
      const names = [s.name, ...((await get<string[]>("projects")) || []).filter((n) => n !== s.name)]
      await set("glyph/" + s.name, s)
      await set("projects", names)
      notice("Project saved locally and downloaded")
    } catch {
      notice("Project downloaded. Browser storage is full.")
    }
  }
  async function openProject() {
    try {
      store((await get<string[]>("projects")) || [])
    } catch {
      store([])
    }
    dialog("Open project")
  }
  async function readProject(obj: Config) {
    try {
      const config = validate(obj)
      await loadImage(config.src)
      patch(config)
      seek(Math.min(config.duration, 4.5))
      fresh.current = true
      dialog("")
      notice("Project opened")
    } catch {
      notice("Invalid project")
    }
  }
  const togglePreview = () => {
    if (!preview) {
      seek(0)
      run(true)
    } else run(false)
    previewing(!preview)
  }
  const ctx = { s, patch, scene, time, seek, panel, open, tool, setTool, notice, upload, track }
  return (
    <Ctx.Provider value={ctx}>
      <main
        className={(preview ? "preview " : "") + (mini ? "miniRail " : "") + (panel ? "" : "noPanel")}
        style={{ "--left": (mini ? 54 : left) + "px", "--right": right + "px" } as CSSProperties}
        onDragOver={(e) => {
          e.preventDefault()
          drop(true)
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) drop(false)
        }}
        onDrop={(e) => {
          e.preventDefault()
          drop(false)
          const f = e.dataTransfer.files[0]
          if (f) upload(f)
        }}
      >
        <header>
          <div className="brand">
            <img src={import.meta.env.BASE_URL + "glyph.svg"} />
            Glyph Studio
          </div>
          <hr />
          <div className="group files">
            <Btn title="New project" click={() => dialog("New project")}>
              <FilePlus2 />
            </Btn>
            <Btn title="Open project" click={openProject}>
              <FolderOpen />
            </Btn>
            <Btn title="Save project" click={saveProject}>
              <Save />
            </Btn>
          </div>
          <hr />
          <div className="group">
            <Btn title="Undo" click={() => undo()} disabled={!history.past.length}>
              <Undo2 />
            </Btn>
            <Btn title="Redo" click={() => undo(true)} disabled={!history.future.length}>
              <Redo2 />
            </Btn>
          </div>
          <Btn
            cls="project"
            title="Project menu"
            click={() => {
              rename(s.name)
              dialog("Project")
            }}
          >
            <span>{s.name}</span>
            <ChevronDown size={14} />
          </Btn>
          <div className="group actions">
            <Btn cls="outline" title="Preview" click={togglePreview}>
              <Play size={15} />
              <span>Preview</span>
            </Btn>
            <Btn
              cls="primary"
              title="Export"
              click={() => {
                run(false)
                dialog("Export")
              }}
              disabled={!scene || busy || !!error}
            >
              Export
              <ArrowUpRight size={17} />
            </Btn>
          </div>
        </header>
        <nav>
          <div className="tools">
            {panels.map(([key, Icon]) => (
              <Btn
                key={key}
                title={key}
                on={key === panel}
                click={() => {
                  open(key === panel ? "" : key)
                  setTool("Select")
                }}
              >
                <Icon />
                <span>{key}</span>
              </Btn>
            ))}
          </div>
          <div className="navFoot">
            <Btn title="Keyboard shortcuts and help" click={() => dialog("Studio guide")}>
              <CircleHelp />
            </Btn>
            <Btn title="Toggle sidebar" click={() => fold(!mini)}>
              {mini ? <PanelLeftOpen /> : <PanelLeftClose />}
            </Btn>
          </div>
          <div className="resize" onPointerDown={(e) => resize(e, resizeLeft, left, 0, 86, 140)} />
        </nav>
        <div className="center">
          <Workspace {...{ preview, playing, play, exit: togglePreview, stats }} />
          {!preview && (
            <Timeline
              {...{
                playing,
                play,
                rate,
                setRate,
                height,
                resize: (e) => resize(e, resizeBottom, 0, height, 146, innerHeight * 0.46),
              }}
            />
          )}
        </div>
        {panel && (
          <aside>
            <div
              className="resize"
              onPointerDown={(e) => resize(e, resizeRight, right, 0, 262, Math.min(480, innerWidth * 0.4))}
            />
            <Inspector />
          </aside>
        )}
        <footer>
          <i />
          {busy ? "Rendering" : error ? "Check settings" : "Ready"}
          <hr />
          <Hash />
          {scene?.points.length.toLocaleString("en-US") || 0} glyphs
          <hr />
          <Scan />
          {scene?.pic.original.join(" × ")} px
          <span className="spacer" />
          <span className="frame">
            Frame {Math.round(time * s.fps)} / {Math.round(s.duration * s.fps)}
          </span>
          <hr />
          <Activity />
          {perf}
        </footer>
        {drag && (
          <div className="drop">
            <Upload />
            Drop an image here
          </div>
        )}
        {(message || error) && (
          <div className="toast" role="status">
            {message || error}
          </div>
        )}
        {modal === "Export" ? (
          <ExportDialog close={() => dialog("")} />
        ) : (
          modal && (
            <Modal title={modal} close={() => dialog("")}>
              {modal === "New project" ? (
                <>
                  <p>
                    Start a new project with your image or the sample portrait. Save your current work first
                    if you want a copy.
                  </p>
                  <button className="wide primary" onClick={() => chooseFile(images, upload)}>
                    <Upload />
                    Upload image
                  </button>
                  <button
                    className="wide"
                    onClick={() => {
                      patch(defaults)
                      seek(4.5)
                      fresh.current = true
                      dialog("")
                    }}
                  >
                    Use sample portrait
                  </button>
                </>
              ) : modal === "Open project" ? (
                <>
                  <button
                    className="wide primary"
                    onClick={() =>
                      chooseFile(".json", async (f) => {
                        try {
                          const obj = JSON.parse(await f.text())
                          await readProject(obj.project)
                        } catch {
                          notice("Could not read project file")
                        }
                      })
                    }
                  >
                    <Folder />
                    Open .glyph.json file
                  </button>
                  {saved.length > 0 && <h3>On this device</h3>}
                  {saved.map((n) => (
                    <button
                      className="wide"
                      key={n}
                      onClick={async () => readProject((await get<Config>("glyph/" + n))!)}
                    >
                      <FileText />
                      {n}
                    </button>
                  ))}
                </>
              ) : modal === "Project" ? (
                <>
                  <label>Project name</label>
                  <input
                    value={name}
                    autoFocus
                    onChange={(e) => rename(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && name.trim()) {
                        patch({ name })
                        dialog("")
                      }
                    }}
                  />
                  <button
                    className="wide primary"
                    disabled={!name.trim()}
                    onClick={() => {
                      patch({ name })
                      dialog("")
                    }}
                  >
                    Rename
                  </button>
                  <button className="wide" onClick={() => dialog("New project")}>
                    <Plus />
                    New project
                  </button>
                  <button className="wide" onClick={openProject}>
                    <FolderOpen />
                    Open project
                  </button>
                  <button className="wide" onClick={saveProject}>
                    <Download />
                    Save project
                  </button>
                </>
              ) : (
                <>
                  <p>
                    Drop or paste an image, select a character source, then export your artwork. Your media
                    stays on this device.
                  </p>
                  <p>
                    Scroll to zoom, drag to pan and double-click to fit. Use the lens to inspect glyphs.
                    Double-click a slider to reset it.
                  </p>
                  <p>
                    Space · Play / pause
                    <br />
                    Arrow keys · Step one frame
                    <br />
                    Ctrl + Z / Y · Undo / redo
                    <br />
                    Ctrl + O / S · Open / save
                    <br />
                    Escape · Exit preview
                  </p>
                </>
              )}
            </Modal>
          )
        )}
      </main>
    </Ctx.Provider>
  )
}
createRoot(document.getElementById("root")!).render(<App />)
