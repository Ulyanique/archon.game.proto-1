import * as THREE from 'three'
import { createCloudTexture } from '../../textures/clouds'

import type { Atmosphere } from '../atmosphere'
export function buildAtmosphereClouds(this: Atmosphere, scene: THREE.Scene): void {
  // Тонкие волокна облаков в небе: без них верх кадра — ровная заливка.
  const cloudTex = createCloudTexture()
  // Плоский слой, а не сегмент сферы: у сферы на зените текстура сходится в «круги».
  this.clouds = new THREE.Mesh(
    new THREE.PlaneGeometry(14000, 14000),
    new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, opacity: 0.42, depthWrite: false, fog: false }),
  )
  this.clouds.rotation.x = -Math.PI / 2
  this.clouds.position.y = 2600
  this.clouds.renderOrder = -9
  this.clouds.frustumCulled = false
  scene.add(this.clouds)
}
