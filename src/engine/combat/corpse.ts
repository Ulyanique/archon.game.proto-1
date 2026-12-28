import * as THREE from 'three'
import { ITEMS } from '../../game/data'
import { addItem } from '../../game/logic'
import { G } from '../../game/store'
import type { Actor } from '../actors'
import { limpPose } from '../anim/limp'
import { audio } from '../audio'
import type { Prop } from '../ctx'
import { X } from '../ctx'
import { RAPIER } from '../physics'

/**
 * Стоящий ящик устойчив: без вращения убитый так и остался бы на ногах. Человек падает туда, куда его толкнули,
 * зверь валится на бок, низкий роевик просто оседает.
 */
function topple(a: Actor, dir: THREE.Vector3) {
  if (a.height < 0.7) return { x: 0, y: 0.6, z: 0 }
  const beast = a.def?.kind === 'beast', flat = Math.hypot(dir.x, dir.z), side = dir.x * Math.cos(a.yaw) - dir.z * Math.sin(a.yaw) < 0 ? -1 : 1
  const [x, z] = beast ? [Math.cos(a.yaw) * side, -Math.sin(a.yaw) * side] : flat > 0.05 ? [dir.x / flat, dir.z / flat] : [-Math.sin(a.yaw), -Math.cos(a.yaw)], speed = 1.5 + 1.6 / Math.sqrt(a.height)
  return { x: z * speed, y: side * 0.5, z: -x * speed }
}

// ───── смерть актёра → физический труп ─────
export function makeCorpse(a: Actor, dir: THREE.Vector3, impulse: number) {
  const P = X.phys
  const h = a.height
  const desc = RAPIER.ColliderDesc.cuboid(0.28 * a.scale, h * 0.5, 0.2 * a.scale)
    .setDensity(a.def?.kind === 'beast' ? 600 : 520)
    .setFriction(0.9)
    .setRestitution(0.05)
  const pos = a.pos.clone()
  pos.y += h * 0.5 + 0.05
  // CCD: тело, отброшенное взрывом, не уходит под пол и сквозь стену за один шаг физики.
  const { rb, col } = P.dynamicBody(pos.x, pos.y, pos.z, desc, { kind: 'prop' }, { ld: 0.3, ad: 0.8, ccd: true, rot: a.yaw })
  const loot = a.rollLoot()
  const prop: Prop = {
    id: 'corpse:' + a.id,
    kind: 'corpse',
    mesh: a.group,
    body: rb,
    col,
    mass: rb.mass(),
    hp: 9999,
    born: X.now,
    home: [pos.x, pos.y, pos.z],
    prevP: pos.clone(),
    curP: pos.clone(),
    prevQ: new THREE.Quaternion(),
    curQ: new THREE.Quaternion(),
    corpse: { loot, name: a.name, looted: loot.length === 0, born: X.now },
  }
  P.owners.set(col.handle, { kind: 'prop', ref: prop })
  const q = rb.rotation()
  prop.prevQ.set(q.x, q.y, q.z, q.w)
  prop.curQ.copy(prop.prevQ)
  const m = Math.min(impulse * 10, prop.mass * 8)
  rb.applyImpulse({ x: dir.x * m, y: Math.max(0.1, dir.y) * m * 0.6 + prop.mass * 1.5, z: dir.z * m }, true)
  rb.setAngvel(topple(a, dir), true)
  a.group.rotation.set(0, 0, 0)
  // мёртвая поза: смещаем центр модели, чтобы он совпал с центром тела
  const holder = new THREE.Group()
  holder.add(a.group)
  a.group.position.set(0, -h * 0.5 - 0.05, 0)
  prop.mesh = holder
  X.scene.add(holder)
  holder.position.copy(pos)
  limpPose(a.model)
  X.props.push(prop)
  const tmp = new THREE.Vector3()
  X.interactables.push({
    id: 'loot:' + prop.id,
    kind: 'corpse',
    radius: 1.1,
    pos: () => {
      const t = rb.translation()
      return tmp.set(t.x, t.y, t.z)
    },
    prompt: () => (prop.corpse && !prop.corpse.looted ? `Обыскать: ${a.name}` : null),
    act: () => {
      if (!prop.corpse || prop.corpse.looted) return
      prop.corpse.looted = true
      const got: string[] = []
      for (const [i, n] of prop.corpse.loot) {
        addItem(i, n, true)
        got.push(`${ITEMS[i].name}${n > 1 ? ' ×' + n : ''}`)
      }
      G().note(got.length ? `Найдено: ${got.join(', ')}` : 'Пусто', got.length ? 'good' : 'info')
      audio.sfx('pickup')
    },
  })
  return prop
}
