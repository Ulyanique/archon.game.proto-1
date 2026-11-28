import * as THREE from 'three'
import { advanceQuest, flag, gainXp, hasItem, setFlag } from '../../game/logic'
import { G } from '../../game/store'
import { batchStaticAssembly, humanDoorLeaf } from '../assemblies'
import { audio } from '../audio'
import { X, makeNoise } from '../ctx'
import { doorMesh } from '../models'
import { RAPIER } from '../physics'
import type { Spec } from '../sites'
import { check } from './checks'
import { _p, addInteract } from './registry'

// ───────────── двери ─────────────
export function doorOpen(s: Spec) {
  return (
    !!(G().flags['door:' + s.id] ?? s.defaultOpen) || !!(s.openFlag && flag(s.openFlag)) || !!(s.lock?.power && flag('archive_breaker_off'))
  )
}

export function spawnDoor(s: Spec, key: string) {
  const mesh = s.mode === 'hinge' ? humanDoorLeaf(s.w, s.h) : doorMesh(s.w, s.h)
  if (s.mode === 'hinge') batchStaticAssembly(mesh)
  mesh.position.set(s.x, s.y, s.z)
  mesh.rotation.y = s.ry
  X.scene.add(mesh)
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.ry)
  const rb = X.phys.world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased()
      .setTranslation(s.x, s.y + s.h / 2, s.z)
      .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }),
  )
  const col = X.phys.world.createCollider(RAPIER.ColliderDesc.cuboid(s.w / 2, s.h / 2, s.mode === 'hinge' ? 0.045 : 0.22), rb)
  X.phys.owners.set(col.handle, { kind: 'door' })
  const d = { spec: s, mesh, body: rb, col, open: doorOpen(s) ? 1 : 0, key, id: s.id, sound: 0 }
  X.doors.push(d)
  poseDoor(d, true)
  const isOpen = () => doorOpen(s)
  addInteract(key, {
    id: 'd:' + s.id,
    kind: 'door',
    radius: Math.max(1.2, s.w * 0.4),
    pos: () => _p.set(s.x, s.y + 1.2, s.z),
    prompt: () => {
      if (isOpen()) return s.gate || s.lock ? null : 'Закрыть'
      if (s.gate) return 'Ворота (закрыты)'
      return s.lock ? `${s.name} — заперто` : `Открыть: ${s.name}`
    },
    act: () => {
      if (isOpen()) {
        if (!s.lock && !s.gate && !s.openFlag) setFlag('door:' + s.id, false)
        return
      }
      if (s.gate) {
        G().note('Ворота закрыты. Допуск выдаёт Боллард — или найдите «технологический проём».', 'warn')
        audio.sfx('bad')
        return
      }
      const lk = s.lock
      if (!lk) {
        setFlag('door:' + s.id, true)
        return
      }
      if (lk.key && hasItem(lk.key)) {
        G().note('Карта допуска принята', 'good')
        setFlag('door:' + s.id, true)
        if (s.openFlag) {
          setFlag(s.openFlag, true)
          advanceQuest('main_power', 'inside')
        }
        return
      }
      if (flag('jam:' + s.id)) {
        if (G().character.special.S >= 7 && hasItem('w_crowbar') && !lk.key) {
          G().note('Вы взламываете дверь монтировкой', 'warn')
          makeNoise(_p.set(s.x, s.y, s.z), 60)
          setFlag('door:' + s.id, true)
          return
        }
        G().note(lk.hack ? 'Замок заклинило. Рядом есть терминал или другой путь.' : 'Замок заклинило.', 'bad')
        return
      }
      const r = check('lockpick', lk.pick)
      if (r === 'success') {
        setFlag('door:' + s.id, true)
        gainXp(40, true)
        if (s.openFlag) {
          setFlag(s.openFlag, true)
          advanceQuest('main_power', 'inside')
        }
      } else if (r === 'partial') G().note('Отмычка скользит… попробуйте ещё раз', 'warn')
      else setFlag('jam:' + s.id, true)
    },
  })
}

export function poseDoor(d: (typeof X.doors)[number], immediate = false) {
  const s = d.spec
  let yaw = s.ry,
    x = s.x,
    y = s.y,
    z = s.z
  if (s.mode === 'hinge') {
    yaw += d.open * 1.45 * (s.swing ?? 1)
    x += ((Math.cos(yaw) - Math.cos(s.ry)) * s.w) / 2
    z -= ((Math.sin(yaw) - Math.sin(s.ry)) * s.w) / 2
  } else {
    const off = d.open * (s.mode === 'up' ? s.h - 0.1 : s.w - 0.2)
    x += s.mode === 'up' ? 0 : Math.cos(s.ry) * off
    z -= s.mode === 'up' ? 0 : Math.sin(s.ry) * off
    y += s.mode === 'up' ? off : 0
  }
  d.mesh.position.set(x, y, z)
  d.mesh.rotation.y = yaw
  const rot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
  if (immediate) {
    d.body.setTranslation({ x, y: y + s.h / 2, z }, true)
    d.body.setRotation(rot, true)
  } else {
    d.body.setNextKinematicTranslation({ x, y: y + s.h / 2, z })
    d.body.setNextKinematicRotation(rot)
  }
}

export function updateDoors(dt: number) {
  for (const d of X.doors) {
    const target = doorOpen(d.spec) ? 1 : 0,
      prev = d.open
    d.open += Math.sign(target - d.open) * Math.min(Math.abs(target - d.open), dt * (d.spec.mode === 'up' ? 0.5 : 0.8))
    if (Math.abs(d.open - prev) > 0 && (prev === 0 || prev === 1)) audio.sfx('door')
    poseDoor(d)
  }
}
