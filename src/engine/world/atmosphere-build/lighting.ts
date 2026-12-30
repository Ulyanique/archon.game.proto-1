import * as THREE from 'three'

import type { Atmosphere } from '../atmosphere'
export function buildAtmosphereLighting(this: Atmosphere, scene: THREE.Scene, shadowSize: number): void {
  this.sun.castShadow = true
  // Охват камеры, bias и normalBias выставляет setShadow от размера карты
  // (shadow-anchor.ts); здесь остаётся только глубина луча.
  this.setShadow(shadowSize)
  const sc = this.sun.shadow.camera as THREE.OrthographicCamera
  sc.near = 1
  sc.far = 400
  sc.updateProjectionMatrix()
  scene.add(this.sun, this.sun.target, this.hemi, this.amb)
}
