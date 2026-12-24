import * as THREE from 'three'
import { mulberry } from '../../noise'
import type { Atmosphere } from '../atmosphere'

const COUNT = 2600
/** Наклон Млечного Пути: полоса, вдоль которой звёзды гуще. */
const BAND = new THREE.Vector3(0.42, 0.56, 0.71).normalize()
const WARM = new THREE.Color('#ffdcb4'), COLD = new THREE.Color('#bcd2ff'), WHITE = new THREE.Color('#f2f5ff')

/** Звёздное небо: почти все звёзды едва заметны, ярких единицы — как в настоящем каталоге. */
export function buildAtmosphereStars(this: Atmosphere, scene: THREE.Scene): void {
  const position = new Float32Array(COUNT * 3), color = new Float32Array(COUNT * 3), size = new Float32Array(COUNT)
  const random = mulberry(99), at = new THREE.Vector3(), tint = new THREE.Color()
  for (let i = 0; i < COUNT; i++) {
    do {
      const a = random() * Math.PI * 2, y = 0.01 + random() * 0.99, r = Math.sqrt(1 - y * y)
      at.set(Math.cos(a) * r, y, Math.sin(a) * r)
    } while (i > COUNT * 0.45 && Math.abs(at.dot(BAND)) > 0.1 + random() * 0.3)
    const magnitude = Math.pow(random(), 9)
    tint.copy(WHITE).lerp(random() > 0.5 ? WARM : COLD, random() * 0.75).multiplyScalar((0.07 + magnitude * 1.25) * (0.35 + 0.65 * Math.min(1, at.y * 4)))
    at.multiplyScalar(4200).toArray(position, i * 3)
    tint.toArray(color, i * 3)
    size[i] = 1.15 + magnitude * 1.9
  }
  const geometry = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.BufferAttribute(position, 3))
    .setAttribute('color', new THREE.BufferAttribute(color, 3))
    .setAttribute('aSize', new THREE.BufferAttribute(size, 1))
  const material = new THREE.PointsMaterial({ size: 1, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending })
  material.name = 'sky-stars'
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = 'attribute float aSize;\n' + shader.vertexShader.replace('gl_PointSize = size;', 'gl_PointSize = size * aSize;')
    // Круглая точка с мягким краем вместо квадрата.
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= smoothstep(.5, .12, length(gl_PointCoord - .5));\n#include <opaque_fragment>')
  }
  material.customProgramCacheKey = () => 'sky-stars-v1'
  this.stars = new THREE.Points(geometry, material)
  this.stars.frustumCulled = false
  this.stars.renderOrder = -9
  scene.add(this.stars)
}
