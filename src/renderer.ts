import { frame, type Scene, type View } from "./motion"
import { rgb } from "./sample"
import type { Config } from "./model"
import type { Atlas } from "./atlas"
const vertex = `#version 300 es
layout(location=0) in vec4 pos;
layout(location=1) in vec4 color;
layout(location=2) in vec3 tex;
uniform vec4 viewport;
uniform vec2 glyph,uv;
out vec4 tone;
out vec2 st;
out float blur;
void main(){
 vec2 pt=vec2(gl_VertexID&1,gl_VertexID>>1);
 float c=cos(pos.w),s=sin(pos.w);
 vec2 px=pos.xy+mat2(c,s,-s,c)*((pt-.5)*pos.z*glyph);
 gl_Position=vec4((px*viewport.xy+viewport.zw)*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
 tone=color;st=tex.xy+pt*uv;blur=tex.z;
}`
const fragment = `#version 300 es
precision highp float;
uniform sampler2D atlas;
uniform vec2 effects;
in vec4 tone;
in vec2 st;
in float blur;
out vec4 outColor;
void main(){
 float m=texture(atlas,st,blur*6.).a;
 float halo=effects.x+effects.y>0.?texture(atlas,st,2.5+effects.y).a:0.;
 float a=clamp((m*(1.16+0.54*smoothstep(2.,4.,log2(max(1.,length(fwidth(st)*vec2(textureSize(atlas,0)))))))+halo*(effects.x+effects.y*tone.a))*tone.a,0.,1.);
 outColor=vec4(tone.rgb*a,a);
}`
export class Renderer {
  gl: WebGL2RenderingContext | null
  prog?: WebGLProgram
  texture?: WebGLTexture
  buffer?: WebGLBuffer
  active?: Atlas
  data = new Float32Array(0)
  el: HTMLCanvasElement
  constructor(el: HTMLCanvasElement) {
    this.el = el
    const gl = (this.gl = el.getContext("webgl2", {
      preserveDrawingBuffer: true,
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
    }))
    if (!gl) return
    const pr = (this.prog = gl.createProgram()!)
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const sh = gl.createShader(type)!
      gl.shaderSource(sh, source)
      gl.compileShader(sh)
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(sh) || "Shader compilation failed")
      gl.attachShader(pr, sh)
      gl.deleteShader(sh)
    }
    gl.linkProgram(pr)
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error("Could not link glyph shaders")
    gl.useProgram(pr)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    this.buffer = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    for (const [i, n, offset] of [
      [0, 4, 0],
      [1, 4, 16],
      [2, 3, 32],
    ]) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, 44, offset)
      gl.vertexAttribDivisor(i, 1)
    }
    this.texture = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, this.texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  }
  dispose() {
    const gl = this.gl
    if (gl) {
      gl.deleteTexture(this.texture!)
      gl.deleteBuffer(this.buffer!)
      gl.deleteProgram(this.prog!)
    }
  }
  render(
    scene: Scene,
    s: Config,
    t: number,
    v: View,
    W: number,
    H: number,
    x = 0,
    y = 0,
    width = W,
    height = H,
  ) {
    const { el, gl } = this,
      {
        a,
        pic: { w, h },
      } = scene
    if (el.width !== width) el.width = width
    if (el.height !== height) el.height = height
    const scale = Math.max(W / w, H / h),
      ox = (W - w * scale) / 2 - x,
      oy = (H - h * scale) / 2 - y
    if (!gl) {
      const g = el.getContext("2d")!
      g.resetTransform()
      g.clearRect(0, 0, width, height)
      if (!s.transparent) {
        g.fillStyle = s.bg
        g.fillRect(0, 0, width, height)
      }
      g.textAlign = "center"
      g.letterSpacing = (s.letter * a.em) / 100 + "px"
      g.wordSpacing = (s.word * a.em) / 100 + "px"
      frame(scene, s, t, v, (X, Y, size, angle, id, r, gc, b, alpha, soft) => {
        const item = a.items[id],
          k = (scale * size) / a.em,
          cs = Math.cos(angle) * k,
          sn = Math.sin(angle) * k
        g.setTransform(cs, sn, -sn, cs, X * scale + ox, Y * scale + oy)
        g.fillStyle = "rgba(" + [r * 255, gc * 255, b * 255, Math.min(1, alpha)] + ")"
        g.font = a.font(item.weight, a.em)
        if (s.glow || s.bloom || soft) {
          g.shadowBlur = (s.glow + s.bloom) * 0.023 + soft * 4
          g.shadowColor = g.fillStyle
        }
        g.fillText(item.text, 0, item.base * a.em)
      })
      return
    }
    if (gl.isContextLost() || gl.drawingBufferWidth !== width || gl.drawingBufferHeight !== height)
      throw Error("Graphics memory limit reached. Try a smaller resolution.")
    gl.viewport(0, 0, width, height)
    const bg = rgb(s.bg)
    if (s.transparent) gl.clearColor(0, 0, 0, 0)
    else gl.clearColor(bg[0], bg[1], bg[2], 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    const loc = (name: string) => gl.getUniformLocation(this.prog!, name)
    if (this.active !== a) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, a.c)
      gl.generateMipmap(gl.TEXTURE_2D)
      this.active = a
      gl.uniform2f(loc("glyph"), a.cw / a.em, a.ch / a.em)
      gl.uniform2f(loc("uv"), a.cw / a.c.width, a.ch / a.c.height)
    }
    gl.uniform4f(loc("viewport"), scale / width, scale / height, ox / width, oy / height)
    gl.uniform2f(loc("effects"), s.glow * 0.014, s.bloom * 0.024)
    const n = Math.max(scene.points.length, ...scene.others.map((arr) => arr.length)) * 22
    if (this.data.length < n) this.data = new Float32Array(n)
    const d = this.data
    let i = 0
    frame(scene, s, t, v, (X, Y, size, angle, id, r, g, b, alpha, soft) => {
      const item = a.items[id]
      d[i++] = X
      d[i++] = Y
      d[i++] = size
      d[i++] = angle
      d[i++] = r
      d[i++] = g
      d[i++] = b
      d[i++] = alpha
      d[i++] = item.u
      d[i++] = item.v
      d[i++] = soft
    })
    if (i) {
      gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, i), gl.DYNAMIC_DRAW)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, i / 11)
    }
  }
}
