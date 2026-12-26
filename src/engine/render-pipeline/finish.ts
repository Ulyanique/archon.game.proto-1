import * as THREE from 'three'
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js'
import { Glow } from './glow'

/** Уровней свечения по качеству: каждый следующий вчетверо дешевле предыдущего. */
export const GLOW_LEVELS = { low: 0, medium: 5, high: 6, ultra: 6 } as const

const fragmentShader = /* glsl */ `varying vec2 vUv;
uniform sampler2D tColor, tGlow; uniform vec2 texel; uniform float glow, sharpen, vignette, grain, seed;
float luma(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
void main() {
  vec3 color = max(texture2D(tColor, vUv).rgb, vec3(0.));
  // Резкость — разница с четырьмя соседями, не выходящая за их яркость: без светлых ореолов.
  vec3 n = texture2D(tColor, vUv + vec2(0., texel.y)).rgb, s = texture2D(tColor, vUv - vec2(0., texel.y)).rgb;
  vec3 e = texture2D(tColor, vUv + vec2(texel.x, 0.)).rgb, w = texture2D(tColor, vUv - vec2(texel.x, 0.)).rgb;
  vec3 low = min(color, min(min(n, s), min(e, w))), high = max(color, max(max(n, s), max(e, w)));
  color = clamp(color + (color - (n + s + e + w) * .25) * sharpen, low, high);
  color = mix(color, texture2D(tGlow, vUv).rgb, glow);
  vec2 center = vUv - .5;
  color *= 1. - vignette * smoothstep(.12, .62, dot(center, center) * 1.55);
  gl_FragColor = vec4(color, 1.);
  #include <tonemapping_fragment>
  // ACES выбеливает насыщенные цвета: возвращаем часть цвета и сажаем тени в холод, света — в тепло.
  vec3 c = gl_FragColor.rgb;
  float y = luma(c);
  c = mix(vec3(y), c, 1.12);
  c += mix(vec3(-.006, .0, .010), vec3(.010, .003, -.010), smoothstep(.02, .6, y)) * smoothstep(0., .08, y);
  gl_FragColor.rgb = clamp(c, 0., 1.);
  #include <colorspace_fragment>
  // Зерно прячет ступени градиента в небе и на тёмных стенах.
  float noise = fract(sin(dot(gl_FragCoord.xy + seed, vec2(12.9898, 78.233))) * 43758.5453) - .5;
  gl_FragColor.rgb += noise * mix(grain, grain * .35, luma(gl_FragColor.rgb));
}`

/**
 * Последний проход мира: свечение, резкость, виньетка, тонирование, цветокоррекция и перевод в sRGB.
 * Всё в одном проходе, чтобы не гонять полный кадр по памяти несколько раз.
 */
export class FinishPass extends Pass {
  readonly glow: Glow
  readonly material = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader, depthTest: false, depthWrite: false,
    uniforms: {
      tColor: { value: null }, tGlow: { value: null }, texel: { value: new THREE.Vector2(1, 1) },
      glow: { value: 0.07 }, sharpen: { value: 0.35 }, vignette: { value: 0.3 }, grain: { value: 0.016 }, seed: { value: 0 },
    },
  })
  private readonly quad = new FullScreenQuad(this.material)
  constructor(levels: number) {
    super()
    this.glow = new Glow(levels)
  }
  override setSize(width: number, height: number) {
    this.glow.setSize(width, height)
    ;(this.material.uniforms.texel!.value as THREE.Vector2).set(1 / Math.max(1, width), 1 / Math.max(1, height))
  }
  override render(renderer: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    this.glow.render(renderer, read)
    const { uniforms } = this.material
    uniforms.tColor!.value = read.texture
    uniforms.tGlow!.value = this.glow.texture
    uniforms.seed!.value = (uniforms.seed!.value + 7.13) % 511
    renderer.setRenderTarget(this.renderToScreen ? null : write)
    this.quad.render(renderer)
  }
  override dispose() {
    this.glow.dispose()
    this.material.dispose()
    this.quad.dispose()
  }
}
