import { sample, type SamplingData } from "./sample"
import type { Task } from "./sampler"
let pic: SamplingData
self.onmessage = ({ data }: { data: Task }) => {
  if (data.pic) pic = data.pic
  const points = sample(pic, data.font, data.s)
  const out = new Float64Array(points.length * 12)
  let i = 0
  for (const p of points) {
    out[i++] = p.x
    out[i++] = p.y
    out[i++] = p.id
    out[i++] = p.size
    out[i++] = p.angle
    out[i++] = p.r
    out[i++] = p.g
    out[i++] = p.b
    out[i++] = p.alpha
    out[i++] = p.v
    out[i++] = p.z
    out[i++] = p.q
  }
  self.postMessage(out, { transfer: [out.buffer] })
}
