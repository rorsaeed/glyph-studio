import { createContext, useContext, useEffect, useState, type ReactNode, type CSSProperties } from "react"
import { ChevronDown, RotateCcw, X, PanelRightClose } from "lucide-react"
import { defaults, clamp, type Config, type Patch } from "./model"
import type { Scene } from "./motion"
import type { Track } from "./audio"
type Studio = {
  s: Config
  patch: (p: Patch) => void
  scene?: Scene
  time: number
  seek: (t: number) => void
  panel: string
  open: (k: string) => void
  tool: string
  setTool: (k: string) => void
  notice: (m: string) => void
  upload: (f: File) => void
  track?: Track
}
export const Ctx = createContext<Studio>(null!)
export const useStudio = () => useContext(Ctx)
export function Btn({
  title,
  children,
  click,
  on = false,
  cls = "",
  disabled = false,
}: {
  title: string
  children: ReactNode
  click: () => void
  on?: boolean
  cls?: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      className={cls + (on ? " active" : "")}
      title={title}
      aria-label={title}
      onClick={click}
      disabled={disabled}
    >
      {children}
    </button>
  )
}
export function Dropdown({
  value,
  list,
  change,
  icon,
  label,
}: {
  value: string
  list: string[]
  change: (v: string) => void
  icon?: ReactNode
  label: string
}) {
  return (
    <div className="select">
      {icon}
      <select value={value} aria-label={label} onChange={(e) => change(e.target.value)}>
        {list.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
      <ChevronDown size={15} />
    </div>
  )
}
export function NumberBox({
  value,
  min,
  max,
  step = 1,
  change,
  label,
  unit = "",
}: {
  value: number
  min: number
  max: number
  step?: number
  change: (v: number) => void
  label: string
  unit?: string
}) {
  const [draft, set] = useState<string>()
  return (
    <label className="num">
      <input
        type="number"
        aria-label={label + " value"}
        value={draft ?? +value.toFixed(3)}
        step={step}
        min={min}
        max={max}
        onChange={(e) => {
          const v = e.target.value
          set(v)
          if (v && +v >= min && +v <= max) change(step === 1 ? Math.round(+v) : +v)
        }}
        onBlur={() => {
          if (draft) change(clamp(step === 1 ? Math.round(+draft) : +draft, min, max))
          set(undefined)
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur()
        }}
      />
      {unit}
    </label>
  )
}
export function Slider({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  unit = "%",
  change,
  reset,
}: {
  label: string
  value: number
  min?: number
  max?: number
  step?: number
  unit?: string
  change: (v: number) => void
  reset?: () => void
}) {
  return (
    <div className="slider">
      <div className="row">
        <span title="Double-click to reset" onDoubleClick={reset}>
          {label}
        </span>
        {reset && (
          <Btn title={"Reset " + label} cls="mini reset" click={reset}>
            <RotateCcw size={12} />
          </Btn>
        )}
        <NumberBox {...{ label, value, min, max, step, unit, change }} />
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onDoubleClick={reset}
        style={{ "--fill": ((value - min) * 100) / (max - min) + "%" } as CSSProperties}
        onChange={(e) => change(+e.target.value)}
      />
    </div>
  )
}
export function Range({
  k,
  label,
  min,
  max,
  unit,
  step,
}: {
  k: keyof Config
  label: string
  min?: number
  max?: number
  unit?: string
  step?: number
}) {
  const { s, patch } = useStudio()
  return (
    <Slider
      {...{ label, min, max, unit, step }}
      value={+s[k]}
      change={(v) => patch({ [k]: v })}
      reset={() => patch({ [k]: defaults[k] })}
    />
  )
}
export function Toggle({ label, on, change }: { label: string; on: boolean; change: (v: boolean) => void }) {
  return (
    <button className="toggle" role="switch" aria-checked={on} onClick={() => change(!on)}>
      {label}
      <i />
    </button>
  )
}
export function Check({ k, label }: { k: keyof Config; label: string }) {
  const { s, patch } = useStudio()
  return <Toggle label={label} on={!!s[k]} change={(v) => patch({ [k]: v })} />
}
export function Section({
  title,
  children,
  action,
}: {
  title?: string
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <section>
      {title && (
        <div className="row secHead">
          <h3>{title}</h3>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string
  children: ReactNode
  close?: () => void
}) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") close?.()
    }
    window.addEventListener("keydown", esc)
    return () => window.removeEventListener("keydown", esc)
  }, [close])
  return (
    <div
      className="shade"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close?.()
      }}
    >
      <div className="modal" role="dialog" aria-label={title}>
        <div className="row">
          <h2>{title}</h2>
          {close && (
            <Btn title="Close" click={close}>
              <X />
            </Btn>
          )}
        </div>
        {children}
      </div>
    </div>
  )
}
export function ClosePanel() {
  const { open } = useStudio()
  return (
    <Btn title="Collapse inspector" click={() => open("")}>
      <PanelRightClose />
    </Btn>
  )
}
export function chooseFile(accept: string, handle: (f: File) => void, multiple = false) {
  const el = document.createElement("input")
  el.type = "file"
  el.accept = accept
  el.multiple = multiple
  el.onchange = () => Array.from(el.files || []).forEach(handle)
  el.click()
}
export const images = "image/jpeg,image/png,image/webp,image/avif"
