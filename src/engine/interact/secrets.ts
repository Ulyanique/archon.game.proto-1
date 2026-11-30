import * as THREE from 'three'
import { addItem, applyEffects, flag, hasPerk, setFlag } from '../../game/logic'
import { G } from '../../game/store'
import { audio } from '../audio'
import { X } from '../ctx'
import { boxGeo } from '../materials'
import { RAPIER } from '../physics'
import type { Spec } from '../sites'
import { check } from './checks'
import { _p, addInteract } from './registry'

export const SECRET_LOOT: Record<string, [string, number][]> = {
  relay_cache: [
    ['art_shunt', 1],
    ['w_sniper', 1],
    ['a_50', 10],
    ['m_radaway', 2],
  ],
}

// ───────────── секреты ─────────────
export const secrets: { s: Spec; mesh: THREE.Mesh; body: RAPIER.RigidBody; key: string; open: number }[] = []

export function spawnSecret(s: Spec, key: string) {
  const m = new THREE.MeshStandardMaterial({
    color: s.floor ? '#8a8a82' : '#a4837a',
    roughness: 0.95,
    emissive: '#ffcc66',
    emissiveIntensity: 0,
  })
  const mesh = new THREE.Mesh(s.floor ? new THREE.BoxGeometry(s.w, 0.06, s.w) : boxGeo(s.w, s.h, 0.32), m)
  mesh.userData.ownedAssemblyGeometry = true
  mesh.position.set(s.x, s.y + (s.floor ? 0.03 : s.h / 2), s.z)
  mesh.rotation.y = s.ry
  mesh.receiveShadow = true
  X.scene.add(mesh)
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.ry)
  const rb = X.phys.world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased()
      .setTranslation(s.x, s.y + (s.floor ? 0.03 : s.h / 2), s.z)
      .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }),
  )
  const col = X.phys.world.createCollider(
    s.floor ? RAPIER.ColliderDesc.cuboid(s.w / 2, 0.03, s.w / 2) : RAPIER.ColliderDesc.cuboid(s.w / 2, s.h / 2, 0.16),
    rb,
  )
  X.phys.owners.set(col.handle, { kind: 'door' })
  const rec = { s, mesh, body: rb, key, open: flag('sec:' + s.id) ? 1 : 0 }
  secrets.push(rec)
  addInteract(key, {
    id: 's:' + s.id,
    kind: 'secret',
    radius: 0.9,
    secret: true,
    pos: () => _p.set(s.x, s.y + (s.floor ? 0.2 : 1.2), s.z),
    prompt: () => (flag('sec:' + s.id) ? null : s.floor ? 'Осмотреть странную плиту' : 'Осмотреть стену'),
    act: () => {
      if (flag('sec:' + s.id)) return
      const diff = 30
      const r = hasPerk('observer') ? 'success' : check('perception', diff)
      if (r === 'fail') {
        G().note('Обычная поверхность. Возможно, вы что-то упускаете…', 'warn')
        return
      }
      setFlag('sec:' + s.id, true)
      G().note('Скрытый механизм сработал!', 'good')
      audio.sfx('door')
      if (s.floor) {
        for (const [i, n] of SECRET_LOOT[s.loot] ?? []) addItem(i, n)
        applyEffects([{ t: 'secret' }])
      } else applyEffects([{ t: 'secret' }])
    },
  })
}

export function updateSecrets(dt: number) {
  const P = X.player
  for (const r of secrets) {
    const s = r.s
    const opened = !!flag('sec:' + s.id)
    r.open += Math.sign((opened ? 1 : 0) - r.open) * Math.min(Math.abs((opened ? 1 : 0) - r.open), dt * 0.6)
    const y = s.y + (s.floor ? 0.03 : s.h / 2) + (s.floor ? -r.open * 0.3 : r.open * (s.h - 0.1))
    r.mesh.position.y = y
    r.body.setNextKinematicTranslation({ x: s.x, y, z: s.z })
    const m = r.mesh.material as THREE.MeshStandardMaterial
    m.emissiveIntensity = hasPerk('observer') && !opened && r.mesh.position.distanceTo(P.pos) < 8 ? 0.25 + Math.sin(X.now * 4) * 0.2 : 0
  }
}
