import * as THREE from 'three'
import { mulberry } from '../../noise'

import type { Atmosphere } from '../atmosphere'
export function buildAtmosphereStars(this: Atmosphere, scene: THREE.Scene): void {
  const sp = new Float32Array(1500 * 3)
  const r = mulberry(99)
  for (let i = 0; i < 1500; i++) {
    const a = r() * 6.283,
      y = 0.05 + r() * 0.95,
      rr = Math.sqrt(1 - y * y)
    sp[i * 3] = Math.cos(a) * rr * 4200
    sp[i * 3 + 1] = y * 4200
    sp[i * 3 + 2] = Math.sin(a) * rr * 4200
  }
  const sg = new THREE.BufferGeometry()
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3))
  this.stars = new THREE.Points(
    sg,
    new THREE.PointsMaterial({
      color: 0xcfe0ff,
      size: 1.8,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    }),
  )
  this.stars.frustumCulled = false
  scene.add(this.stars)
}
