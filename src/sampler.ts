import { sample, type Point, type FontData, type SamplingData } from "./sample"
import type { Config } from "./model"
import type { Atlas } from "./atlas"
import type { Picture } from "./vision"
export type Task = { font: FontData; pic?: SamplingData; s: Config }
type Request = { pic: Picture; a: Atlas; s: Config; finish: (p: Point[]) => void }
let worker: Worker | undefined,
  active: Request | undefined,
  latest: Request | undefined,
  previous: WeakRef<Picture> | undefined
function start(job: Request) {
  active = job
  const { pic, a, s } = job,
    { lengths, avg, n, cum, order, total } = a,
    { d, lum, w, h, darkSilhouette } = pic
  const task: Task = {
    font: { lengths, avg, n, cum, order, total },
    s: { ...s, src: "", audio: "", customFont: "", targets: [] },
  }
  if (previous?.deref() !== pic) {
    task.pic = { d, lum, w, h, darkSilhouette }
    previous = new WeakRef(pic)
  }
  worker!.postMessage(task)
}
function complete(data?: Float64Array) {
  const points: Point[] = []
  if (data)
    for (let i = 0; i < data.length; i += 12) {
      points.push({
        x: data[i],
        y: data[i + 1],
        id: data[i + 2],
        size: data[i + 3],
        angle: data[i + 4],
        r: data[i + 5],
        g: data[i + 6],
        b: data[i + 7],
        alpha: data[i + 8],
        v: data[i + 9],
        z: data[i + 10],
        q: data[i + 11],
      })
    }
  if (active) active.finish(data ? points : sample(active.pic, active.a, active.s))
  active = undefined
  if (latest) {
    const next = latest
    latest = undefined
    if (worker) start(next)
    else next.finish(sample(next.pic, next.a, next.s))
  }
}
export async function sampleAsync(pic: Picture, a: Atlas, s: Config) {
  if (!window.Worker || !window.WeakRef) return sample(pic, a, s)
  if (!worker) {
    try {
      worker = new Worker(new URL("./sample.worker.ts", import.meta.url), { type: "module" })
      worker.onmessage = (e) => complete(e.data)
      worker.onerror = () => {
        worker?.terminate()
        worker = undefined
        previous = undefined
        complete()
      }
    } catch {
      return sample(pic, a, s)
    }
  }
  return new Promise<Point[]>((finish) => {
    const job = { pic, a, s, finish }
    if (active) {
      latest?.finish([])
      latest = job
    } else start(job)
  })
}
