import * as THREE from 'three'
import { createCloudMaterial } from '../../shaders/clouds'
import type { Atmosphere } from '../atmosphere'

/** Полусфера чуть больше неба над горизонтом: облака сходятся вдаль, а не обрываются краем плоскости. */
export function buildAtmosphereClouds(this: Atmosphere, scene: THREE.Scene): void {
  this.clouds = new THREE.Mesh(new THREE.SphereGeometry(4300, 32, 8, 0, Math.PI * 2, 0, Math.PI / 2), createCloudMaterial(this.sky))
  this.clouds.renderOrder = -8
  this.clouds.frustumCulled = false
  scene.add(this.clouds)
}
