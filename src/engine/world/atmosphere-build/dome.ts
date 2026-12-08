import * as THREE from 'three'
import { createSkyMaterial } from '../../shaders/sky'

import type { Atmosphere } from '../atmosphere'
export function buildAtmosphereDome(this: Atmosphere, scene: THREE.Scene): void {
  const geo = new THREE.SphereGeometry(1, 32, 16)
  const m = createSkyMaterial(this.uniforms)
  this.dome = new THREE.Mesh(geo, m)
  this.dome.scale.setScalar(4500)
  this.dome.renderOrder = -10
  this.dome.frustumCulled = false
  scene.add(this.dome)
}
