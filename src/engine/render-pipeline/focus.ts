import * as THREE from 'three'
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js'

const TAPS = 48
/** Наибольший радиус размытия в долях высоты кадра. */
const MAX_RADIUS = 0.028

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`

const fragmentShader = /* glsl */ `
#include <packing>
varying vec2 vUv;
uniform sampler2D tColor, tDepth;
uniform float cameraNear, cameraFar, focus, blur, aspect;

float distanceAt(vec2 uv) {
  return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, cameraNear, cameraFar);
}
// Кружок нерезкости тонкой линзы: растёт от плоскости резкости, у горизонта выходит на предел.
float circle(float distance) {
  return clamp(abs(distance - focus) / max(distance, 0.05) * 1.6 * blur, 0.0, 1.0);
}
void main() {
  float here = distanceAt(vUv), own = circle(here);
  vec3 sum = texture2D(tColor, vUv).rgb;
  float total = 1.0;
  for (int i = 1; i < ${TAPS}; i++) {
    float ring = sqrt(float(i) / float(${TAPS})), turn = float(i) * 2.39996323;
    vec2 uv = vUv + vec2(cos(turn) / aspect, sin(turn)) * ring * blur * ${MAX_RADIUS};
    float there = distanceAt(uv), spread = circle(there);
    // Точка за нами размывает нас не сильнее, чем размыты мы сами: резкий предмет не обрастает ореолом.
    if (there > here) spread = min(spread, own);
    float weight = smoothstep(ring - 0.12, ring + 0.12, spread);
    sum += texture2D(tColor, uv).rgb * weight;
    total += weight;
  }
  gl_FragColor = vec4(sum / total, 1.0);
}`

/** Глубина резкости фоторежима. Глубину берёт у прохода контактных теней и второй раз сцену не рисует. */
export class FocusPass extends Pass {
  readonly material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      tColor: { value: null },
      tDepth: { value: null },
      cameraNear: { value: 0.1 },
      cameraFar: { value: 1000 },
      focus: { value: 6 },
      blur: { value: 0 },
      aspect: { value: 1 },
    },
  })
  private readonly quad = new FullScreenQuad(this.material)
  constructor(private readonly camera: THREE.PerspectiveCamera, depth: THREE.Texture) {
    super()
    this.material.uniforms.tDepth.value = depth
  }
  set(focus: number, blur: number) {
    this.material.uniforms.focus.value = focus
    this.material.uniforms.blur.value = blur
  }
  override render(renderer: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    const { uniforms } = this.material, { near, far, aspect } = this.camera
    uniforms.tColor.value = read.texture
    uniforms.cameraNear.value = near
    uniforms.cameraFar.value = far
    uniforms.aspect.value = aspect
    renderer.setRenderTarget(this.renderToScreen ? null : write)
    this.quad.render(renderer)
  }
  override dispose() {
    this.material.dispose()
    this.quad.dispose()
  }
}
