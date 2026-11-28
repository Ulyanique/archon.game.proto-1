import * as THREE from 'three'

import type { Atmosphere } from '../atmosphere'
export function buildAtmosphereLighting(this: Atmosphere, scene: THREE.Scene, shadowSize: number): void {
  this.sun.castShadow = true
  this.setShadow(shadowSize)
  const sc = this.sun.shadow.camera as THREE.OrthographicCamera
  sc.left = sc.bottom = -70
  sc.right = sc.top = 70
  sc.near = 1
  sc.far = 400
  this.sun.shadow.bias = -0.0004
  this.sun.shadow.normalBias = 0.05
  scene.add(this.sun, this.sun.target, this.hemi, this.amb)
}
