import * as THREE from 'three'
import { audio } from '../audio'
import { X } from '../ctx'
import { boxGeo, mat } from '../materials'
import { RAPIER } from '../physics'
import type { Spec } from '../sites'
import { _p, addInteract } from './registry'

// ───────────── лифты ─────────────
export function spawnLift(s: Spec, key: string) {
  const label: string = s.label ?? 'Грузовой подъёмник'
  const sz = s.size
  const g = new THREE.Group()
  const top = new THREE.Mesh(boxGeo(sz, 0.3, sz), mat('metal'))
  top.userData.ownedAssemblyGeometry = true
  g.add(top)
  const hz = new THREE.Mesh(boxGeo(sz + 0.02, 0.1, 0.25), mat('hazard'))
  hz.userData.ownedAssemblyGeometry = true
  hz.position.set(0, 0.12, sz / 2 - 0.12)
  g.add(hz)
  const hz2 = hz.clone()
  hz2.position.z = -sz / 2 + 0.12
  g.add(hz2)
  g.position.set(s.x, s.y + 0.15, s.z)
  X.scene.add(g)
  const rb = X.phys.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(s.x, s.y + 0.15, s.z))
  const col = X.phys.world.createCollider(RAPIER.ColliderDesc.cuboid(sz / 2, 0.15, sz / 2).setFriction(1), rb)
  X.phys.owners.set(col.handle, { kind: 'lift' })
  // onArrive(top) — необязательный хук: вызывается один раз, когда платформа доехала до верха или низа.
  const L = { key, mesh: g, body: rb, y: s.y + 0.15, y0: s.y + 0.15, y1: s.y1 - 0.15, target: s.y + 0.15, x: s.x, z: s.z, size: sz, dy: 0, onArrive: s.onArrive as ((top: boolean) => void) | undefined }
  X.lifts.push(L)
  addInteract(key, {
    id: 'l:' + s.id,
    kind: 'lift',
    radius: 2.2,
    pos: () => _p.set(s.x, L.y + 1.2, s.z),
    prompt: () =>
      Math.abs(L.y - L.target) > 0.05 ? null : L.y < (L.y0 + L.y1) / 2 ? `${label}: вверх` : `${label}: вниз`,
    act: () => {
      L.target = L.y < (L.y0 + L.y1) / 2 ? L.y1 : L.y0
      audio.sfx('door')
    },
  })
}

export function updateLifts(dt: number) {
  const P = X.player
  for (const L of X.lifts) {
    const d = Math.sign(L.target - L.y) * Math.min(Math.abs(L.target - L.y), dt * 1.8)
    L.dy = d
    if (d !== 0) {
      const on = Math.abs(P.pos.x - L.x) < L.size / 2 && Math.abs(P.pos.z - L.z) < L.size / 2 && Math.abs(P.pos.y - (L.y + 1.05)) < 0.65
      if (on) {
        P.pos.y += d
        P.vel.y = Math.max(P.vel.y, 0)
      }
      for (const pr of X.props) {
        const t = pr.body.translation()
        if (Math.abs(t.x - L.x) < L.size / 2 && Math.abs(t.z - L.z) < L.size / 2 && t.y > L.y && t.y < L.y + 1.5 && !pr.held)
          pr.body.setTranslation({ x: t.x, y: t.y + d, z: t.z }, true)
      }
    }
    L.y += d
    if (d !== 0 && Math.abs(L.target - L.y) < 1e-6) {
      L.y = L.target
      L.onArrive?.(L.target === L.y1)
    }
    L.mesh.position.y = L.y
    L.body.setNextKinematicTranslation({ x: L.x, y: L.y, z: L.z })
  }
}
