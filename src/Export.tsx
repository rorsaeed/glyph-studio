import { useState, useEffect, useRef } from "react"
import { Download, Image, Film } from "lucide-react"
import { Modal, Dropdown, Slider, Toggle, NumberBox, useStudio } from "./controls"
import { download, ratios, ratio } from "./model"
import { supported, still, video } from "./output"
const images = ["PNG", "JPEG", "WebP", "SVG"],
  movies = ["MP4", "WebM", "MOV", "GIF", "PNG sequence"]
const sizes: Record<string, number> = {
  "720p": 1280,
  "1080p": 1920,
  "1440p": 2560,
  "Full HD": 1920,
  "2K": 2048,
  "4K": 3840,
  "8K": 7680,
}
export default function ExportDialog({ close }: { close: () => void }) {
  const { s, patch, scene, time, track, notice } = useStudio()
  const [movie, tab] = useState(false),
    [format, fmt] = useState("PNG"),
    [res, setRes] = useState("4K"),
    [aspect, aspectSet] = useState("Original"),
    [name, rename] = useState(s.name),
    [custom, dimensions] = useState([1920, 1080]),
    [quality, qualitySet] = useState(95),
    [aa, aaSet] = useState(false),
    [paths, pathSet] = useState(false),
    [dpi, dpiSet] = useState(false),
    [alpha, alphaSet] = useState(s.transparent),
    [current, frameSet] = useState(false),
    [mbps, bitrateSet] = useState(36),
    [sound, soundSet] = useState(true)
  const [state, status] = useState(""),
    [warning, warn] = useState(""),
    [progress, setProgress] = useState(-1),
    [start, started] = useState(0)
  const controller = useRef<AbortController | null>(null)
  const { pic } = scene!,
    r = ratio(aspect, pic.w / pic.h),
    long = sizes[res] || Math.max(...pic.original)
  const even = (v: number) => Math.max(2, Math.round(v / 2) * 2)
  const [w, h] =
    res === "Custom"
      ? custom
      : res === "Original" && aspect === "Original"
        ? pic.original
        : [even(long * Math.min(1, r)), even(long * Math.min(1, 1 / r))]
  const codec = ["MP4", "WebM", "MOV"].includes(format),
    trans = ["PNG", "WebP", "SVG", "WebM", "PNG sequence"].includes(format),
    bitrate = mbps * 1000000
  const eta = Math.ceil(((performance.now() - start) * 0.001 * (1 - progress)) / progress)
  useEffect(() => {
    let done = false
    warn("")
    if (w * h > 68000000 || w > 16384 || h > 16384) {
      status("Choose a smaller image (up to 68 megapixels).")
      return
    }
    if (movie && format === "GIF" && w * h > 2200000) {
      status("GIF supports up to 2.2 megapixels here. Try 720p.")
      return
    }
    if (!codec) {
      status("")
      return
    }
    if (w % 2 || h % 2) {
      status("Video width and height must be even.")
      return
    }
    status("Checking encoder…")
    supported(format, w, h, bitrate, s.fps, trans && alpha)
      .then((ok) => {
        if (!done)
          status(ok ? "" : "This encoder or size is unavailable here. Try 1080p, WebM or a PNG sequence.")
      })
      .catch(() => {
        if (!done) status("Encoder unavailable. Try WebM or a PNG sequence.")
      })
    return () => {
      done = true
    }
  }, [movie, format, w, h, s.fps, bitrate, alpha])
  function sizeSelect(v: string) {
    if (v === "Custom") dimensions([w, h])
    setRes(v)
  }
  async function go() {
    const ctl = (controller.current = new AbortController())
    warn("")
    setProgress(0)
    started(performance.now())
    try {
      const opts = {
        format,
        width: w,
        height: h,
        quality,
        dpi,
        paths,
        samples: aa ? 2 : 1,
        still: !current,
        time,
        bitrate,
        track,
        signal: ctl.signal,
        progress: setProgress,
      }
      const settings = { ...s, transparent: alpha && trans, mute: !sound || s.mute }
      const file = await (movie ? video : still)(scene!, settings, opts)
      if (!ctl.signal.aborted) {
        download(file, name.trim() + "." + (format === "PNG sequence" ? "zip" : format.toLowerCase()))
        close()
        notice(format + " exported · " + w + " × " + h)
      }
    } catch (e) {
      if (!ctl.signal.aborted) warn((e as Error).message || "Encoding failed. Try a lower resolution.")
    } finally {
      setProgress(-1)
    }
  }
  return (
    <Modal title="Export artwork" close={progress < 0 ? close : undefined}>
      {progress >= 0 ? (
        <>
          <p>
            {format} · {w} × {h} · {Math.round(progress * 100)}%
          </p>
          <progress value={progress} max="1" />
          <p>{progress > 0 ? "About " + eta + " seconds remaining" : "Preparing render…"}</p>
          <button className="wide" onClick={() => controller.current?.abort()}>
            Cancel export
          </button>
        </>
      ) : (
        <>
          <div className="tabs">
            {[false, true].map((v, i) => (
              <button
                key={i}
                className={v === movie ? "active" : ""}
                onClick={() => {
                  if (movie !== v) {
                    tab(v)
                    fmt(v ? "MP4" : "PNG")
                    setRes("4K")
                  }
                }}
              >
                {v ? <Film /> : <Image />}
                {v ? "Video" : "Image"}
              </button>
            ))}
          </div>
          <label>Filename</label>
          <input value={name} onChange={(e) => rename(e.target.value)} />
          <div className="duo">
            <div>
              <label>Format</label>
              <Dropdown
                label="Format"
                list={movie ? movies : images}
                value={format}
                change={(v) => {
                  fmt(v)
                  if (v === "GIF") setRes("720p")
                }}
              />
            </div>
            <div>
              <label>Resolution</label>
              <Dropdown
                label="Resolution"
                list={
                  movie
                    ? ["720p", "1080p", "1440p", "4K", "8K", "Custom"]
                    : ["Original", "Full HD", "2K", "4K", "8K", "Custom"]
                }
                value={res}
                change={sizeSelect}
              />
            </div>
          </div>
          {res === "Custom" ? (
            <div className="row">
              Width
              <NumberBox
                min={1}
                max={16384}
                value={w}
                label="Width"
                change={(v) => dimensions([Math.round(v), h])}
              />
              Height
              <NumberBox
                min={1}
                max={16384}
                value={h}
                label="Height"
                change={(v) => dimensions([w, Math.round(v)])}
              />
            </div>
          ) : (
            <div className="row">
              Aspect ratio
              <Dropdown label="Aspect ratio" value={aspect} list={ratios} change={aspectSet} />
            </div>
          )}
          {Math.abs(w / h - pic.w / pic.h) > 0.005 && (
            <p>The artwork will be center-cropped to fill this frame.</p>
          )}
          {movie ? (
            <>
              <div className="row">
                Frame rate
                <Dropdown
                  label="Export FPS"
                  list={[24, 25, 30, 50, 60].map((n) => n + " fps")}
                  value={s.fps + " fps"}
                  change={(v) => patch({ fps: parseInt(v) })}
                />
              </div>
              <Slider
                label="Duration"
                unit="s"
                min={1}
                max={120}
                step={0.5}
                value={s.duration}
                change={(duration) => patch({ duration })}
              />
              {codec && (
                <>
                  <div className="row">
                    Quality
                    <div className="group">
                      {[8, 18, 36].map((v, i) => (
                        <button className={mbps === v ? "active" : ""} key={i} onClick={() => bitrateSet(v)}>
                          {["Compact", "Standard", "High"][i]}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Slider label="Bitrate" unit="Mbps" min={1} max={150} value={mbps} change={bitrateSet} />
                  {track && !s.mute && <Toggle label="Include audio" on={sound} change={soundSet} />}
                </>
              )}
              {!codec && (
                <p>
                  Silent export.{" "}
                  {format === "GIF"
                    ? "GIF timing is rounded to centiseconds."
                    : "ZIP archives are limited to 1.5 GB."}
                </p>
              )}
            </>
          ) : (
            <>
              <Dropdown
                label="Frame"
                list={["Completed artwork", "Current animation frame"]}
                value={current ? "Current animation frame" : "Completed artwork"}
                change={(v) => frameSet(v.startsWith("Current"))}
              />
              {["WebP", "JPEG"].includes(format) && (
                <Slider label="Image quality" value={quality} min={1} change={qualitySet} />
              )}
              {format === "SVG" ? (
                <>
                  <Toggle label="Convert glyphs to paths" on={paths} change={pathSet} />
                  <p>
                    Vector output omits raster glow and lens blur. Text requires the selected fonts. Only
                    outline fonts you have permission to use.
                  </p>
                </>
              ) : (
                <Toggle label="2× supersampling" on={aa} change={aaSet} />
              )}
              {["PNG", "JPEG"].includes(format) && (
                <Toggle label="300 DPI metadata" on={dpi} change={dpiSet} />
              )}
            </>
          )}
          {trans && <Toggle label="Transparent background" on={alpha} change={alphaSet} />}
          <p>
            {w} × {h} px {movie ? " · " + Math.round(s.fps * s.duration) + " frames" : ""}
            {codec
              ? " · " +
                (format === "WebM" ? "VP9" : "H.264") +
                " · ~" +
                (((mbps + (track && sound && !s.mute ? 0.16 : 0)) * s.duration) / 8).toFixed(1) +
                " MB"
              : ""}
          </p>
          {(warning || state) && <p role="alert">{warning || state}</p>}
          <button className="wide primary" disabled={!!state || !name.trim()} onClick={go}>
            <Download />
            Export {format}
          </button>
        </>
      )}
    </Modal>
  )
}
