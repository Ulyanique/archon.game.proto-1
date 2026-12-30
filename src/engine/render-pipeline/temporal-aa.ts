import * as THREE from 'three'
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js'

export const TAAU_FLAG = 'taau'
export const TAAU_STORAGE_KEY = 'archon.taau'

/** Во сколько раз beauty-цепочка рендерится ниже дисплейного разрешения при TAAU. */
export const TAAU_SCALE = 0.75

/**
 * По умолчанию включён только на ультра-профиле: там внутреннее разрешение ×2
 * (pr) упирается в фрагменты и пропускную способность, а цепочка 0.75 даёт
 * заметный выигрыш GPU без видимой потери качества (замер на реальном железе:
 * 40.7 → 17.2 мс GPU на разных сценах). Включение на любом профиле —
 * `?taau=1`/`archon.taau = '1'`, отключение на ультра — `?taau=0`/`'0'`;
 * параметр важнее хранилища, хранилище важнее профиля.
 */
export function taauEnabled(search: string, stored: string | null, quality: string): boolean {
  const param = new URLSearchParams(search).get(TAAU_FLAG)
  if (param === '1') return true
  if (param === '0') return false
  if (stored === '1') return true
  if (stored === '0') return false
  return quality === 'ultra'
}

export function taauFlagEnabled(quality: string): boolean {
  return taauEnabled(globalThis.location?.search ?? '', globalThis.localStorage?.getItem(TAAU_STORAGE_KEY) ?? null, quality)
}

/** Halton-последовательность (индекс кадра с нуля): равномерное покрытие полупиксельной сетки джиттера. */
export function halton(index: number, base: number): number {
  let result = 0
  let fraction = 1 / base
  let i = index + 1
  while (i > 0) {
    result += fraction * (i % base)
    i = Math.floor(i / base)
    fraction /= base
  }
  return result
}

/** Смещение камеры в долях пикселя текущего кадра: [-0.5, 0.5) по обеим осям. */
export function jitterOffset(frame: number): [number, number] {
  return [halton(frame, 2) - 0.5, halton(frame, 3) - 0.5]
}

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`

const accumulateFragmentShader = /* glsl */ `
#include <packing>
varying vec2 vUv;
uniform sampler2D tColor, tDepth, tHistory;
uniform mat4 uInvViewProj, uPrevViewProj;
uniform float uPrevValid, uNear, uFar, uWeight;
uniform vec2 uTexel;

void main() {
  float depth = texture2D(tDepth, vUv).x;
  vec3 current = texture2D(tColor, vUv).rgb;
  float dist = -perspectiveDepthToViewZ(depth, uNear, uFar);
  vec3 accum = current;
  // Глубина очищенного g-buffer (небо, отсечённые в AO-проходе далёкие меши) = 1: история там не нужна и опасна.
  if (uPrevValid > 0.5 && depth < 0.99999) {
    vec4 world4 = uInvViewProj * vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
    vec3 world = world4.xyz / world4.w;
    vec4 prevClip = uPrevViewProj * vec4(world, 1.0);
    vec2 prevUv = prevClip.xy / prevClip.w * 0.5 + 0.5;
    vec4 hist = texture2D(tHistory, prevUv);
    // Та же защита, что у временной AO: засчитываем историю, только если точка мира
    // легла на ту же поверхность (экранная дистанция совпала). Движущиеся объекты и
    // края отбрасываются, выходы за кадр — границами UV.
    bool inside = prevClip.w > 0.0
      && all(greaterThanEqual(prevUv, vec2(0.0))) && all(lessThanEqual(prevUv, vec2(1.0)));
    if (inside && abs(prevClip.w - hist.a) <= max(0.35, prevClip.w * 0.03)) {
      vec3 lo = current, hi = current;
      for (int dx = -1; dx <= 1; dx++) for (int dy = -1; dy <= 1; dy++) {
        vec3 s = texture2D(tColor, vUv + vec2(float(dx), float(dy)) * uTexel).rgb;
        lo = min(lo, s); hi = max(hi, s);
      }
      accum = mix(current, clamp(hist.rgb, lo, hi), uWeight);
    }
  }
  gl_FragColor = vec4(accum, dist);
}`

const blitFragmentShader = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tColor;
void main() { gl_FragColor = vec4(texture2D(tColor, vUv).rgb, 1.0); }`

/**
 * Временное разрешение TAAU: beauty-цепочка композитора работает в
 * `TAAU_SCALE` от дисплейного разрешения (см. WorldRenderPipeline.resize), а этот
 * проход последним доводит картинку до полного разрешения: история в дисплейном
 * разрешении (rgb + линейная дистанция в A), репроекция по глубине GTAO и матрицам
 * прошлой камеры, накопление с весом 0.9 и neighbourhood clamp 3×3 текущего кадра.
 * Джиттер камеры (Halton) накладывает пайплайн перед кадром; матрицы этого прохода
 * считаются уже по заджиттеренной проекции. Работает в дисплейном домене после
 * FinishPass (ACES/sRGB): для спайка приемлемо, нативный HDR-вариант — позже.
 * SMAA при включённом TAAU не ставится: временное сглаживание его заменяет.
 */
export class TemporalAAResolvePass extends Pass {
  readonly accumulateMaterial = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader: accumulateFragmentShader,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tColor: { value: null },
      tDepth: { value: null },
      tHistory: { value: null },
      uInvViewProj: { value: new THREE.Matrix4() },
      uPrevViewProj: { value: new THREE.Matrix4() },
      uPrevValid: { value: 0 },
      uNear: { value: 1 },
      uFar: { value: 1000 },
      uWeight: { value: 0.9 },
      uTexel: { value: new THREE.Vector2(1, 1) },
    },
  })
  readonly blitMaterial = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader: blitFragmentShader,
    depthTest: false,
    depthWrite: false,
    uniforms: { tColor: { value: null } },
  })
  /** Номер кадра для Halton-джиттера; пайплайн читает его и инкрементирует проход. */
  frame = 0
  private readonly accumulateQuad = new FullScreenQuad(this.accumulateMaterial)
  private readonly blitQuad = new FullScreenQuad(this.blitMaterial)
  private read = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false })
  private write = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false })
  private readonly prevViewProj = new THREE.Matrix4()
  private readonly viewProj = new THREE.Matrix4()
  private depthSource?: { depthTexture?: THREE.Texture }
  private hasPrev = false
  private displayWidth = 1
  private displayHeight = 1

  constructor(private readonly camera: THREE.PerspectiveCamera) {
    super()
    // Последний проход композитора: рендерим сразу на экран, обмен буферами не нужен.
    this.needsSwap = false
    this.read.texture.name = 'taa-history-a'
    this.write.texture.name = 'taa-history-b'
  }

  /** Источник глубины того же кадра (GTAO g-buffer); читается каждый кадр лениво. */
  setDepthSource(source: { depthTexture?: THREE.Texture }) {
    this.depthSource = source
  }

  /** Дисплейное разрешение истории; композитор зовёт setSize с низким разрешением, поэтому размер задаёт пайплайн. */
  setDisplaySize(width: number, height: number) {
    const w = Math.max(1, Math.floor(width))
    const h = Math.max(1, Math.floor(height))
    if (w === this.displayWidth && h === this.displayHeight) return
    this.displayWidth = w
    this.displayHeight = h
    this.read.setSize(w, h)
    this.write.setSize(w, h)
    ;(this.accumulateMaterial.uniforms.uTexel!.value as THREE.Vector2).set(1 / w, 1 / h)
    this.hasPrev = false
  }

  override setSize(_width: number, _height: number) {
    // Размер истории — дисплейный, его ставит пайплайн через setDisplaySize.
  }

  override render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget) {
    const depthTexture = this.depthSource?.depthTexture
    const { uniforms } = this.accumulateMaterial
    ;(this.blitMaterial.uniforms.tColor!.value as THREE.Texture | null) = readBuffer.texture
    const oldAutoClear = renderer.autoClear
    renderer.autoClear = false
    if (depthTexture && this.displayWidth > 1) {
      uniforms.tColor!.value = readBuffer.texture
      uniforms.tDepth!.value = depthTexture
      uniforms.tHistory!.value = this.read.texture
      this.viewProj.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse)
      ;(uniforms.uInvViewProj!.value as THREE.Matrix4).copy(this.viewProj).invert()
      ;(uniforms.uPrevViewProj!.value as THREE.Matrix4).copy(this.prevViewProj)
      uniforms.uPrevValid!.value = this.hasPrev ? 1 : 0
      uniforms.uNear!.value = this.camera.near
      uniforms.uFar!.value = this.camera.far
      renderer.setRenderTarget(this.write)
      this.accumulateQuad.render(renderer)
      const done = this.write
      this.write = this.read
      this.read = done
      this.prevViewProj.copy(this.viewProj)
      this.hasPrev = true
      ;(this.blitMaterial.uniforms.tColor!.value as THREE.Texture | null) = this.read.texture
    }
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer)
    this.blitQuad.render(renderer)
    renderer.autoClear = oldAutoClear
    this.frame++
  }

  override dispose() {
    this.read.dispose()
    this.write.dispose()
    this.accumulateMaterial.dispose()
    this.accumulateQuad.dispose()
    this.blitMaterial.dispose()
    this.blitQuad.dispose()
  }
}
