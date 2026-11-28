import { MegaManagerMake } from './mega-manager-methods/make'
import type { Collider } from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { Physics } from '../physics'
import { heightAt, MEGA_CELL, megaForCell, type Mega } from '../terrain'

// ───────────────────────── Мега-структуры ─────────────────────────
export class MegaManager {
  group = new THREE.Group()
  built = new Map<string, { g: THREE.Group; m: Mega; col?: Collider; y: number }>()
  silMat = new THREE.MeshBasicMaterial({ color: 0x20282c, fog: false })
  lightMat = new THREE.MeshBasicMaterial({ color: 0xffb050, fog: false })
  constructor(
    scene: THREE.Scene,
    private phys: Physics,
  ) {
    scene.add(this.group)
  }

  private make(m: Mega): THREE.Group {
    return MegaManagerMake.call(this, m)
  }
  update(px: number, pz: number, fog: THREE.Color, night: number) {
    const R = 3600
    const i0 = Math.floor((px - R) / MEGA_CELL),
      i1 = Math.floor((px + R) / MEGA_CELL),
      j0 = Math.floor((pz - R) / MEGA_CELL),
      j1 = Math.floor((pz + R) / MEGA_CELL)
    const keep = new Set<string>()
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const m = megaForCell(i, j)
        if (!m) continue
        if (Math.hypot(m.x - px, m.z - pz) > R) continue
        keep.add(m.id)
        let b = this.built.get(m.id)
        if (!b) {
          const g = this.make(m)
          const y = heightAt(m.x, m.z) - 22
          g.position.set(m.x, y, m.z)
          this.group.add(g)
          b = { g, m, y }
          this.built.set(m.id, b)
        }
        const near = Math.hypot(m.x - px, m.z - pz) < m.w * 4 + 260
        if (near && !b.col) {
          const hx = m.type === 'slab' ? m.w * 1.6 : m.type === 'spire' ? m.w * 0.8 : m.w * 2.4,
            hz = m.type === 'slab' ? 22 : m.type === 'spire' ? m.w * 0.8 : m.w * 0.7
          b.col = this.phys.staticBox(m.x, b.y + 50, m.z, hx, 50, hz, 0, { kind: 'static' })
        } else if (!near && b.col) {
          this.phys.removeCollider(b.col)
          b.col = undefined
        }
      }
    for (const [id, b] of this.built)
      if (!keep.has(id)) {
        this.group.remove(b.g)
        b.g.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
        if (b.col) this.phys.removeCollider(b.col)
        this.built.delete(id)
      }
    // Силуэт, а не «белый памятник»: слабее подмешиваем туман и держим тон холодным.
    this.silMat.color.setRGB(0.026, 0.033, 0.042).lerp(fog, 0.34)
    this.lightMat.color
      .setRGB(1, 0.7, 0.32)
      .multiplyScalar(0.25 + night * 0.9)
      .lerp(fog, 0.25 * (1 - night))
  }
}
