import * as THREE from 'three'
import type { World } from '../streaming'
export function WorldUpdateFires(this: World, dt: number): void {
  for (const c of this.chunks.values()) {
    if (!c.fires) continue
    for (const f of c.fires) {
      f.t += dt
      const k = 0.85 + Math.sin(f.t * 11) * 0.09 + Math.sin(f.t * 23.7) * 0.05
      f.inner.scale.set(0.9 + Math.sin(f.t * 17) * 0.08, k, 0.9 + Math.cos(f.t * 15) * 0.08)
      f.outer.scale.set(1 + Math.sin(f.t * 7.3) * 0.06, 0.95 + Math.sin(f.t * 9.1) * 0.1, 1 + Math.cos(f.t * 6.1) * 0.06)
      f.outer.rotation.y += dt * 0.8
      f.inner.rotation.y -= dt * 1.4
      const p = (f.sparks.geometry as THREE.BufferGeometry).attributes.position as THREE.BufferAttribute
      for (let i = 0; i < p.count; i++) {
        const ph = (f.t * (0.35 + (i % 5) * 0.07) + i * 0.137) % 1
        const a = i * 2.399 + f.t * 0.4
        const r = 0.16 * (1 - ph) + 0.02
        p.setXYZ(i, Math.cos(a) * r, ph * 1.1, Math.sin(a) * r)
      }
      p.needsUpdate = true
    }
  }
}
