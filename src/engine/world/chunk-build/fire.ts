import * as THREE from 'three'
import { mat } from '../../materials'
import { Chunk } from '../chunk'
export function buildFire(c: Chunk, f: { x: number; y: number; z: number }, ox: number, oz: number): void {
  const g = new THREE.Group()
  g.position.set(f.x - ox, f.y, f.z - oz)
  const inner = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 7), mat('fire'))
  inner.position.y = 1.0
  const outer = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 7), mat('fireOuter'))
  outer.position.y = 1.05
  g.add(inner, outer)
  c.group.add(g)
  // угли/искры: маленькие точки, поднимаются и гаснут
  const sparks = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(18 * 3), 3)),
    new THREE.PointsMaterial({
      color: 0xffb060,
      size: 0.07,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  sparks.position.y = 1.0
  g.add(sparks)
  c.fires = c.fires ?? []
  c.fires.push({ g, inner, outer, sparks, t: 0 })
  c.geos.push(inner.geometry, outer.geometry, sparks.geometry)
}
