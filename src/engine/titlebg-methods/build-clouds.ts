import * as THREE from 'three'
import type { TitleBackdrop } from '../titlebg'
import { VIEW } from '../titlebg-resources'
export function TitleBackdropBuildClouds(this: TitleBackdrop): void {
  const n = 320
  const pos = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2,
      r = 120 + Math.random() * 900
    pos[i * 3] = VIEW.x + Math.cos(a) * r
    pos[i * 3 + 1] = 120 + Math.random() * 260
    pos[i * 3 + 2] = VIEW.z + Math.sin(a) * r
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const m = new THREE.PointsMaterial({ color: 0xd9b48c, size: 9, transparent: true, opacity: 0.16, depthWrite: false, fog: true })
  this.runtime.cloud = new THREE.Points(g, m)
  this.runtime.cloud.frustumCulled = false
  this.scene.add(this.runtime.cloud)
}
