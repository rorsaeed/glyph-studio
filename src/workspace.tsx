import { useState, useRef, useEffect, useLayoutEffect } from "react"
import {
  Hand,
  MousePointer2,
  Scan,
  Maximize,
  Minimize,
  Columns2,
  Plus,
  Minus,
  Focus,
  Search,
  Upload,
  Play,
  Pause,
  X,
} from "lucide-react"
import { useStudio, Btn, chooseFile, images } from "./controls"
import { baseView, unproject, transform } from "./motion"
import { Renderer } from "./renderer"
import { clamp } from "./model"
import { levels } from "./audio"
export function Workspace({
  preview,
  playing,
  play,
  exit,
  stats,
}: {
  preview: boolean
  playing: boolean
  play: () => void
  exit: () => void
  stats: (s: string) => void
}) {
  const { s, patch, scene, tool, setTool, time, track, notice, upload } = useStudio()
  const box = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    lens = useRef<HTMLCanvasElement>(null),
    comparison = useRef<HTMLCanvasElement>(null)
  const [dim, size] = useState([1, 1]),
    [v, view] = useState(baseView),
    [mouse, move] = useState<number[]>([0.5, 0.5]),
    [split, compare] = useState(false)
  const drag = useRef<number[]>([]),
    renderer = useRef<Renderer | null>(null),
    magnifier = useRef<Renderer | null>(null),
    fps = useRef([0, 0, 0])
  const w = scene?.pic.w || 3,
    h = scene?.pic.h || 2,
    k = Math.min(dim[0] / w, dim[1] / h),
    W = Math.max(1, Math.round(w * k)),
    H = Math.max(1, Math.round(h * k))
  useLayoutEffect(() => {
    const ob = new ResizeObserver(([entry]) => size([entry.contentRect.width, entry.contentRect.height]))
    ob.observe(box.current!)
    return () => ob.disconnect()
  }, [])
  useEffect(() => {
    view(baseView)
    compare(false)
  }, [s.src, preview, s.angle, s.aspect])
  useEffect(() => {
    renderer.current = new Renderer(canvas.current!)
    return () => {
      renderer.current?.dispose()
      magnifier.current?.dispose()
    }
  }, [])
  useEffect(() => {
    if (!scene || !renderer.current) return
    const R = renderer.current,
      ms = performance.now()
    const ratio = Math.min(2.4, Math.max(1.8, devicePixelRatio)) * (playing && fps.current[2] > 35 ? 0.6 : 1)
    const frameView = {
      ...(preview ? baseView : v),
      mouse: preview ? undefined : mouse,
      sound: levels(track, s, time),
    }
    try {
      R.render(scene, s, time, frameView, Math.round(W * ratio), Math.round(H * ratio))
      if (tool === "Magnify" && !preview) {
        const m = (magnifier.current ??= new Renderer(lens.current!))
        const z = 10
        m.render(
          scene,
          s,
          time,
          frameView,
          Math.round(W * z),
          Math.round(H * z),
          Math.round(mouse[0] * W * z - 200),
          Math.round(mouse[1] * H * z - 200),
          400,
          400,
        )
      }
      if (split) {
        const c = comparison.current!,
          g = c.getContext("2d")!
        c.width = w
        c.height = h
        const { zoom, offsetX, offsetY, rot } = transform(s, time, frameView, w, h)
        g.translate(offsetX, offsetY)
        g.rotate(rot)
        g.scale(zoom, zoom)
        g.drawImage(scene.pic.c, -w / 2, -h / 2)
      }
    } catch (e) {
      notice(String(e))
    }
    const spent = performance.now() - ms
    const a = fps.current
    if (ms - a[0] > 500 || !playing) {
      stats(
        (R.gl ? "WebGL 2" : "Canvas") +
          "  ·  " +
          (playing && a[1] ? Math.round((1000 * a[1]) / (ms - a[0])) + " fps" : Math.ceil(spent) + " ms"),
      )
      fps.current = [ms, 0, spent]
    } else a[1]++
  }, [scene, v, tool, mouse, time, W, H, s, track, preview, split, playing])
  function zoom(factor: number, x = 0.5, y = 0.5) {
    const z = clamp(v.zoom * factor, 1, 48)
    view(
      z === 1
        ? baseView
        : {
            zoom: z,
            x: ((v.x + 0.5 - x) * z) / v.zoom + x - 0.5,
            y: ((v.y + 0.5 - y) * z) / v.zoom + y - 0.5,
          },
    )
  }
  function pos(e: React.MouseEvent) {
    const b = e.currentTarget.getBoundingClientRect()
    return [clamp((e.clientX - b.left) / b.width), clamp((e.clientY - b.top) / b.height)]
  }
  const drawing = tool.endsWith("detail")
  const touches = useRef(new Map<number, number[]>()),
    pinch = useRef(0)
  function releaseTouch(e: React.PointerEvent) {
    touches.current.delete(e.pointerId)
    pinch.current = 0
    const other = touches.current.values().next().value
    if (other) drag.current = [other[0], other[1], v.x, v.y]
  }
  function pointer(e: React.PointerEvent, down: boolean) {
    const [x, y] = pos(e),
      hold = e.currentTarget.hasPointerCapture(e.pointerId)
    if (preview) return
    if (down) {
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current = [x, y, v.x, v.y]
    }
    if (e.pointerType === "touch" && (hold || down)) {
      touches.current.set(e.pointerId, [x, y])
      if (touches.current.size === 2) {
        const [a, b] = Array.from(touches.current.values())
        const dist = Math.hypot((a[0] - b[0]) * W, (a[1] - b[1]) * H)
        if (pinch.current && dist) zoom(dist / pinch.current, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        pinch.current = dist
        return
      }
    }
    if (split || tool === "Magnify" || s.anim === "Interactive Repulsion" || drawing) move([x, y, 1])
    if (!down && !hold) return
    const [xx, yy] = unproject(s, time, v, w, h, x, y)
    if (split) return
    if (drawing) {
      patch({
        marks: [...s.marks, { x: xx, y: yy, r: 0.042 / v.zoom, v: tool === "Add detail" ? 1 : -0.94 }],
      })
      return
    }
    if (tool === "Focus" && down) {
      patch({ fx: clamp(xx) * 100, fy: clamp(yy) * 100 })
      notice("Focal point updated")
      setTool("Select")
      return
    }
    if (!down && (tool === "Pan" || tool === "Select")) {
      const [a, b, c, d] = drag.current
      view({ ...v, x: c + x - a, y: d + y - b })
    }
  }
  const tools = [
    ["Select", MousePointer2],
    ["Pan", Hand],
    ["Magnify", Search],
    ["Focus", Focus],
  ] as const
  const full = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : box.current?.requestFullscreen().catch(() => notice("Fullscreen unavailable"))
  return (
    <div className="workspace" ref={box}>
      <div
        className={"art " + (s.transparent ? "checker" : "")}
        style={{
          width: W,
          height: H,
          cursor: split
            ? "ew-resize"
            : drawing || tool === "Focus"
              ? "crosshair"
              : tool === "Magnify"
                ? "zoom-in"
                : tool === "Pan"
                  ? "grab"
                  : "default",
        }}
        onPointerDown={(e) => pointer(e, true)}
        onPointerMove={(e) => pointer(e, false)}
        onPointerUp={releaseTouch}
        onPointerCancel={releaseTouch}
        onPointerLeave={() => {
          if (s.anim === "Interactive Repulsion") {
            let q = 1
            const release = () => {
              q -= 0.075
              move(([x, y]) => [x, y, Math.max(0, q)])
              if (q > 0) requestAnimationFrame(release)
            }
            release()
          }
        }}
        onWheel={(e) => {
          if (!preview) zoom(Math.exp(-e.deltaY * 0.0015), ...pos(e))
        }}
        onDoubleClick={() => view(baseView)}
      >
        <canvas ref={canvas} aria-label="Typographic artwork" />
        <canvas
          ref={comparison}
          hidden={!split}
          style={{ position: "absolute", inset: 0, clipPath: "inset(0 " + (1 - mouse[0]) * 100 + "% 0 0)" }}
        />
        {split && <div className="split" style={{ left: mouse[0] * 100 + "%" }} />}
        <canvas
          className="lens"
          ref={lens}
          hidden={tool !== "Magnify" || preview || split}
          style={{ left: mouse[0] * 100 + "%", top: mouse[1] * 100 + "%" }}
        />
        {tool === "Focus" && <Focus className="focus" style={{ left: s.fx + "%", top: s.fy + "%" }} />}
      </div>
      {!preview ? (
        <>
          <div className="float topLeft">
            <Btn title="Upload image" click={() => chooseFile(images, upload)}>
              <Upload size={16} />
              Upload image
            </Btn>
          </div>
          <div className="float topRight">
            <Btn
              title="Compare original"
              on={split}
              click={() => {
                move([0.5, 0.5])
                compare(!split)
              }}
            >
              <Columns2 />
            </Btn>
            <Btn title="Fullscreen" click={full}>
              <Maximize />
            </Btn>
          </div>
          <div className="float toolbar">
            {tools.map(([name, Icon]) => (
              <Btn
                key={name}
                title={name}
                on={tool === name}
                click={() => {
                  compare(false)
                  setTool(tool === name ? "Select" : name)
                }}
              >
                <Icon />
              </Btn>
            ))}
            <hr />
            <Btn title="Zoom out" click={() => zoom(1 / 1.3)}>
              <Minus />
            </Btn>
            <Btn cls="percent" title="Reset zoom" click={() => view(baseView)}>
              {Math.round(v.zoom * 100)}%
            </Btn>
            <Btn title="Zoom in" click={() => zoom(1.3)}>
              <Plus />
            </Btn>
            <hr />
            <Btn title="Fit to screen" click={() => view(baseView)}>
              <Scan />
            </Btn>
          </div>
        </>
      ) : (
        <div className="float toolbar previewtools">
          <Btn title="Play or pause" click={play}>
            {playing ? <Pause /> : <Play />}
          </Btn>
          <Btn title="Fullscreen" click={full}>
            <Minimize />
          </Btn>
          <Btn title="Exit preview" click={exit}>
            <X />
          </Btn>
        </div>
      )}
    </div>
  )
}
