import * as THREE from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'

const vertexShader = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`
/** Тринадцать выборок пятью квадратами. На первом шаге яркая точка весит меньше: иначе искра мигает квадратом. */
const down = /* glsl */ `varying vec2 vUv; uniform sampler2D tColor; uniform vec2 texel; uniform float first;
float weigh(vec3 c){ return first > .5 ? 1. / (1. + max(c.r, max(c.g, c.b))) : 1.; }
vec3 at(float x, float y){ return min(texture2D(tColor, vUv + vec2(x, y) * texel).rgb, vec3(60.)); }
void main() {
  vec3 a = at(-2., 2.), b = at(0., 2.), c = at(2., 2.), d = at(-2., 0.), e = at(0., 0.), f = at(2., 0.), g = at(-2., -2.), h = at(0., -2.), i = at(2., -2.);
  vec3 mid = (at(-1., 1.) + at(1., 1.) + at(-1., -1.) + at(1., -1.)) * .25;
  vec3 q0 = (a + b + d + e) * .25, q1 = (b + c + e + f) * .25, q2 = (d + e + g + h) * .25, q3 = (e + f + h + i) * .25;
  float w = weigh(mid) * .5, w0 = weigh(q0) * .125, w1 = weigh(q1) * .125, w2 = weigh(q2) * .125, w3 = weigh(q3) * .125;
  vec3 sum = (mid * w + q0 * w0 + q1 * w1 + q2 * w2 + q3 * w3) / (w + w0 + w1 + w2 + w3);
  // Не число в одном пикселе размазалось бы свечением на весь кадр.
  gl_FragColor = vec4(sum.r >= 0. && sum.g >= 0. && sum.b >= 0. ? sum : vec3(0.), 1.);
}`
const up = /* glsl */ `varying vec2 vUv; uniform sampler2D tColor, tBase; uniform vec2 texel; uniform float spread;
vec3 at(float x, float y){ return texture2D(tColor, vUv + vec2(x, y) * texel).rgb; }
void main() {
  vec3 wide = (at(-1., 1.) + at(1., 1.) + at(-1., -1.) + at(1., -1.) + (at(0., 1.) + at(-1., 0.) + at(1., 0.) + at(0., -1.)) * 2. + at(0., 0.) * 4.) / 16.;
  gl_FragColor = vec4(mix(texture2D(tBase, vUv).rgb, wide, spread), 1.);
}`

const material = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false })

/**
 * Свечение без порога: кадр уменьшается цепочкой вдвое и собирается обратно. Рассеяние в глазу и
 * объективе действует на весь свет, поэтому лампа светится вдвое ярче стены сама собой.
 */
export class Glow {
  private readonly targets: THREE.WebGLRenderTarget[] = []
  private readonly results: THREE.WebGLRenderTarget[] = []
  private readonly down = material(down, { tColor: { value: null }, texel: { value: new THREE.Vector2() }, first: { value: 0 } })
  private readonly up = material(up, { tColor: { value: null }, tBase: { value: null }, texel: { value: new THREE.Vector2() }, spread: { value: 0.62 } })
  private readonly quad = new FullScreenQuad(this.down)
  constructor(readonly levels: number) {
    const options = { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter } as const
    for (let i = 0; i < levels; i++) {
      this.targets.push(new THREE.WebGLRenderTarget(1, 1, options))
      if (i < levels - 1) this.results.push(new THREE.WebGLRenderTarget(1, 1, options))
    }
  }
  get texture() { return this.results[0]!.texture }
  /** Память цепочки: треть кадра на вниз и столько же на обратный ход. */
  get resources() { return [...this.targets, ...this.results, this.down, this.up] }
  setSize(width: number, height: number) {
    for (let i = 0; i < this.levels; i++) {
      const w = Math.max(1, width >> (i + 1)), h = Math.max(1, height >> (i + 1))
      this.targets[i]!.setSize(w, h)
      this.results[i]?.setSize(w, h)
    }
  }
  render(renderer: THREE.WebGLRenderer, source: THREE.WebGLRenderTarget) {
    const { targets, results, down, up, quad } = this
    quad.material = down
    let from = source
    for (let i = 0; i < targets.length; i++) {
      down.uniforms.tColor!.value = from.texture
      ;(down.uniforms.texel!.value as THREE.Vector2).set(1 / from.width, 1 / from.height)
      down.uniforms.first!.value = i === 0 ? 1 : 0
      renderer.setRenderTarget(targets[i]!)
      quad.render(renderer)
      from = targets[i]!
    }
    quad.material = up
    for (let i = results.length - 1; i >= 0; i--) {
      up.uniforms.tColor!.value = from.texture
      up.uniforms.tBase!.value = targets[i]!.texture
      ;(up.uniforms.texel!.value as THREE.Vector2).set(1 / from.width, 1 / from.height)
      renderer.setRenderTarget(results[i]!)
      quad.render(renderer)
      from = results[i]!
    }
  }
  dispose() {
    for (const item of this.resources) item.dispose()
    this.quad.dispose()
  }
}
