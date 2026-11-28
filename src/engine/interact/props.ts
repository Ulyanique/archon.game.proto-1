import * as THREE from 'three'
import { ITEMS } from '../../game/data'
import { addItem, advanceQuest, setFlag } from '../../game/logic'
import { audio } from '../audio'
import { explode } from '../combat'
import type { Prop } from '../ctx'
import { X } from '../ctx'
import { barrelMesh, crateMesh, pickupMesh, std } from '../models'
import { hash2 } from '../noise'
import { RAPIER } from '../physics'
import { _p } from './registry'

// ───────────── динамические объекты ─────────────
export function spawnProp(
  id: string,
  type: string,
  kind: string,
  x: number,
  y: number,
  z: number,
  size: number,
  key?: string,
  opts: any = {},
): Prop | null {
  const mod = X.propMods[id]
  if (mod) {
    if (mod[1] < -5000) return null
    x = mod[0]
    y = mod[1]
    z = mod[2]
  }
  let desc: RAPIER.ColliderDesc,
    mesh: THREE.Object3D,
    explosive = false,
    hp = 9999
  if (type === 'crate') {
    desc = RAPIER.ColliderDesc.cuboid(0.5 * size, 0.5 * size, 0.5 * size).setDensity(110)
    mesh = crateMesh(size, kind)
  } else if (type === 'barrel') {
    explosive = kind === 'fuel' || (kind !== 'rad' && hash2(Math.floor(x), Math.floor(z), 3) < 0.28)
    const k = explosive ? 'fuel' : kind
    desc = RAPIER.ColliderDesc.cylinder(0.45, 0.3).setDensity(220)
    mesh = barrelMesh(k)
    if (explosive) hp = 45
  } else if (type === 'grenade') {
    desc = RAPIER.ColliderDesc.ball(0.07).setDensity(5000).setRestitution(0.45)
    mesh = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), std('#3b4a2c', { m: 0.5 }))
  } else if (type === 'item') {
    desc = RAPIER.ColliderDesc.cuboid(0.15, 0.1, 0.11).setDensity(300).setRestitution(0.1)
    mesh = pickupMesh(opts.cat ?? 'component')
  } else return null
  desc.setFriction(0.75).setRestitution(type === 'grenade' ? 0.45 : 0.12)
  const { rb, col } = X.phys.dynamicBody(x, y, z, desc, { kind: 'prop' }, { ccd: type === 'grenade', ld: 0.05, ad: 0.5 })
  mesh.position.set(x, y, z)
  X.scene.add(mesh)
  const p: Prop = {
    id,
    kind: type === 'barrel' && explosive ? 'barrel_fuel' : type,
    mesh,
    body: rb,
    col,
    mass: rb.mass(),
    hp,
    chunk: key,
    explosive,
    born: X.now,
    home: [x, y, z],
    prevP: new THREE.Vector3(x, y, z),
    curP: new THREE.Vector3(x, y, z),
    prevQ: new THREE.Quaternion(),
    curQ: new THREE.Quaternion(),
  }
  X.phys.owners.set(col.handle, { kind: 'prop', ref: p })
  X.props.push(p)
  return p
}

export function spawnDrop(item: string, n: number, pos: THREE.Vector3, vel?: THREE.Vector3) {
  const id = 'drop:' + Math.floor(Math.random() * 1e9)
  const p = spawnProp(id, 'item', 'item', pos.x, pos.y, pos.z, 1, undefined, { cat: ITEMS[item].cat })
  if (!p) return
  p.pickup = { item, n }
  if (vel) p.body.setLinvel({ x: vel.x, y: vel.y, z: vel.z }, true)
  registerPickup(p, undefined)
}

export function registerPickup(p: Prop, key?: string) {
  const it = p.pickup!
  X.interactables.push({
    id: 'pk:' + p.id,
    kind: 'pickup',
    chunk: key,
    radius: 0.6,
    pos: () => {
      const t = p.body.translation()
      return _p.set(t.x, t.y, t.z)
    },
    prompt: () => (p.dead ? null : `Взять: ${ITEMS[it.item].name}${it.n > 1 ? ' ×' + it.n : ''}`),
    act: () => {
      if (p.dead) return
      addItem(it.item, it.n)
      audio.sfx('pickup')
      if (!p.id.startsWith('drop:')) setFlag('picked:' + p.id, true)
      if (it.quest) advanceQuest(it.quest, 'go')
      removeProp(p)
    },
  })
}

export function removeProp(p: Prop) {
  if (p.dead) return
  p.dead = true
  if (X.player && X.player.held === p) X.player.held = null
  X.scene.remove(p.mesh)
  X.phys.removeBody(p.body)
  const i = X.props.indexOf(p)
  if (i >= 0) X.props.splice(i, 1)
  X.interactables = X.interactables.filter((q) => q.id !== 'pk:' + p.id && q.id !== 'loot:' + p.id)
}

export function syncProps() {
  for (const p of X.props) {
    if (p.held || !p.body.isSleeping()) {
      p.prevP.copy(p.curP)
      p.prevQ.copy(p.curQ)
      const t = p.body.translation(),
        r = p.body.rotation()
      p.curP.set(t.x, t.y, t.z)
      p.curQ.set(r.x, r.y, r.z, r.w)
    } else {
      p.prevP.copy(p.curP)
      p.prevQ.copy(p.curQ)
    }
  }
}

export function renderProps(alpha: number) {
  for (const p of X.props) {
    p.mesh.position.lerpVectors(p.prevP, p.curP, alpha)
    p.mesh.quaternion.slerpQuaternions(p.prevQ, p.curQ, alpha)
  }
}

export function stepPropLogic(dt: number) {
  for (const p of [...X.props]) {
    if (p.dead) continue
    if (p.fuse !== undefined) {
      p.fuse -= dt
      if (p.fuse <= 0) {
        const t = p.body.translation()
        const pos = new THREE.Vector3(t.x, t.y + 0.1, t.z)
        const grenade = p.kind === 'grenade'
        removeProp(p)
        X.propMods[p.id] = [0, -9999, 0]
        explode(pos, grenade ? 8 : 7, grenade ? 130 : 100, grenade ? 'player' : 'prop')
        continue
      }
    }
    if ((p.kind === 'item' && X.now - p.born > 900) || (p.kind === 'corpse' && X.now - p.born > 240)) {
      removeProp(p)
      continue
    }
    const t = p.body.translation()
    if (t.y < -400) removeProp(p)
  }
}
