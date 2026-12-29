import * as THREE from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'

export const TAO_FLAG = 'tao'
export const TAO_STORAGE_KEY = 'archon.tao'

/**
 * Аккумуляция включена по умолчанию везде, где есть AO-проход (medium+):
 * ghosting на быстром движении проверен стендом (спин на шумовом полу, спринт
 * ≤1.2% пикселей, разворот ≤5.8% при среднем |Δ| 3.2/255), а цена кадра на
 * программном GL в пределах шума. Отключение — `?tao=0` или `archon.tao = '0'`;
 * параметр важнее хранилища.
 */
export function taoEnabled(search: string, stored: string | null): boolean {
  const param = new URLSearchParams(search).get(TAO_FLAG)
  if (param === '1') return true
  if (param === '0') return false
  return stored !== '0'
}
export function temporalAOEnabled(): boolean {
  return taoEnabled(globalThis.location?.search ?? '', globalThis.localStorage?.getItem(TAO_STORAGE_KEY) ?? null)
}

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`

const fragmentShader = /* glsl */ `
#include <packing>
varying vec2 vUv;
uniform sampler2D tAO, tDepth, tHistory;
uniform mat4 uInvViewProj, uPrevViewProj;
uniform float uPrevValid, uNear, uFar, uWeight;
uniform vec2 uTexel;

void main() {
  float depth = texture2D(tDepth, vUv).x;
  float ao = texture2D(tAO, vUv).r;
  float dist = -perspectiveDepthToViewZ(depth, uNear, uFar);
  float accum = ao;
  if (uPrevValid > 0.5) {
    vec4 world4 = uInvViewProj * vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
    vec3 world = world4.xyz / world4.w;
    vec4 prevClip = uPrevViewProj * vec4(world, 1.0);
    vec2 prevUv = prevClip.xy / prevClip.w * 0.5 + 0.5;
    vec4 hist = texture2D(tHistory, prevUv);
    // История засчитывается, только если точка мира легла на ту же поверхность:
    // экранная дистанция совпала с сохранённой с прошлого кадра. Движущиеся объекты
    // и края отбрасываются сравнением глубины, выходы за кадр — границами UV.
    bool inside = prevClip.w > 0.0
      && all(greaterThanEqual(prevUv, vec2(0.0))) && all(lessThanEqual(prevUv, vec2(1.0)));
    if (inside && abs(prevClip.w - hist.g) <= max(0.35, prevClip.w * 0.03)) {
      float lo = ao, hi = ao;
      for (int dx = -1; dx <= 1; dx++) for (int dy = -1; dy <= 1; dy++) {
        float s = texture2D(tAO, vUv + vec2(float(dx), float(dy)) * uTexel).r;
        lo = min(lo, s); hi = max(hi, s);
      }
      accum = mix(ao, clamp(hist.r, lo, hi), uWeight);
    }
  }
  gl_FragColor = vec4(accum, dist, 0.0, 1.0);
}`

const blendFragmentShader = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tColor, tAO;
uniform float uIntensity;
void main() {
  vec3 color = texture2D(tColor, vUv).rgb;
  float ao = texture2D(tAO, vUv).r;
  gl_FragColor = vec4(color * mix(vec3(1.0), vec3(ao), uIntensity), 1.0);
}`

/**
 * Временная аккумуляция GTAO за флагом: история AO (R) и линейная дистанция (G)
 * в ping-pong рендер-таргетах в разрешении AO. Репроекция — по глубине текущего кадра
 * и матрицам прошлой камеры; движущиеся объекты отбрасываются сравнением дистанций,
 * а neighbourhood clamp не даёт истории увести AO за пределы текущих соседей.
 * Установившийся кадр тот же, что без аккумуляции: усредняется тот же сигнал.
 * Бленд свой, а не штатный GTAO: история хранит в G дистанцию, и штатный бленд
 * читает rgb целиком — дистанция ушла бы в зелёный канал картинки.
 */
export class TemporalAO {
  readonly material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tAO: { value: null },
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
  readonly blendMaterial = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader: blendFragmentShader,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tColor: { value: null },
      tAO: { value: null },
      uIntensity: { value: 0.55 },
    },
  })
  private readonly quad = new FullScreenQuad(this.material)
  private readonly blendQuad = new FullScreenQuad(this.blendMaterial)
  private read = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false })
  private write = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false })
  private readonly prevViewProj = new THREE.Matrix4()
  private readonly viewProj = new THREE.Matrix4()
  private hasPrev = false

  constructor() {
    this.read.texture.name = 'temporal-ao-history-a'
    this.write.texture.name = 'temporal-ao-history-b'
  }

  setSize(width: number, height: number) {
    const w = Math.max(1, Math.floor(width))
    const h = Math.max(1, Math.floor(height))
    this.read.setSize(w, h)
    this.write.setSize(w, h)
    ;(this.material.uniforms.uTexel!.value as THREE.Vector2).set(1 / w, 1 / h)
    this.hasPrev = false
  }

  /** Один шаг аккумуляции; возвращает текстуру накопленного AO этого кадра. */
  update(
    renderer: THREE.WebGLRenderer,
    aoTexture: THREE.Texture,
    depthTexture: THREE.Texture,
    camera: {
      near: number
      far: number
      projectionMatrix: THREE.Matrix4
      projectionMatrixInverse: THREE.Matrix4
      matrixWorld: THREE.Matrix4
      matrixWorldInverse: THREE.Matrix4
    },
  ): THREE.Texture {
    const { uniforms } = this.material
    uniforms.tAO!.value = aoTexture
    uniforms.tDepth!.value = depthTexture
    uniforms.tHistory!.value = this.read.texture
    ;(uniforms.uInvViewProj!.value as THREE.Matrix4)
      .multiplyMatrices(camera.projectionMatrixInverse, camera.matrixWorld)
    this.viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    ;(uniforms.uPrevViewProj!.value as THREE.Matrix4).copy(this.prevViewProj)
    uniforms.uPrevValid!.value = this.hasPrev ? 1 : 0
    uniforms.uNear!.value = camera.near
    uniforms.uFar!.value = camera.far
    renderer.setRenderTarget(this.write)
    this.quad.render(renderer)
    renderer.setRenderTarget(null)
    const done = this.write
    this.write = this.read
    this.read = done
    this.prevViewProj.copy(this.viewProj)
    this.hasPrev = true
    return this.read.texture
  }

  /** Применяет накопленный AO к beauty: color × mix(1, ao, intensity) — та же формула, что у штатного бленда GTAO. */
  blend(renderer: THREE.WebGLRenderer, beautyTexture: THREE.Texture, intensity: number, target: THREE.WebGLRenderTarget | null) {
    const { uniforms } = this.blendMaterial
    uniforms.tColor!.value = beautyTexture
    uniforms.tAO!.value = this.read.texture
    uniforms.uIntensity!.value = intensity
    renderer.setRenderTarget(target)
    this.blendQuad.render(renderer)
  }

  dispose() {
    this.read.dispose()
    this.write.dispose()
    this.material.dispose()
    this.quad.dispose()
    this.blendMaterial.dispose()
    this.blendQuad.dispose()
  }
}
