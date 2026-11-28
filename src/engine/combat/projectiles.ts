import * as THREE from 'three'
import type { Actor } from '../actors'
import type { Projectile } from '../ctx'
import { X } from '../ctx'
import { resolveHit } from './hit'
import { _d, _v, bm, boltGeo, tracerGeo } from './resources'

export function fireProjectile(o: {
  pos: THREE.Vector3
  dir: THREE.Vector3
  speed: number
  dmg: number
  owner: Projectile['owner']
  gravity: boolean
  color: string
  src?: Actor
  weapon?: string
  mass?: number
  bolt?: boolean
  aimedPart?: string
}) {
  const color = new THREE.Color(o.color).getHex()
  const mesh = new THREE.Mesh(o.bolt ? boltGeo : tracerGeo, bm(color))
  mesh.position.copy(o.pos)
  mesh.frustumCulled = false
  const p: Projectile = {
    mesh,
    pos: o.pos.clone(),
    prev: o.pos.clone(),
    vel: o.dir.clone().normalize().multiplyScalar(o.speed),
    dmg: o.dmg,
    owner: o.owner,
    gravity: o.gravity,
    life: o.bolt ? 6 : 3,
    src: o.src,
    weapon: o.weapon,
    mass: o.mass ?? 0.01,
    partMul: 1,
    kind: o.bolt ? 'bolt' : 'bullet',
    aimedPart: o.aimedPart,
  }
  if (!o.bolt) mesh.lookAt(o.pos.clone().add(p.vel))
  X.scene.add(mesh)
  X.projectiles.push(p)
  return p
}

export function stepProjectiles(dt: number) {
  const P = X.phys
  for (let i = X.projectiles.length - 1; i >= 0; i--) {
    const p = X.projectiles[i]
    p.life -= dt
    p.prev.copy(p.pos)
    if (p.gravity) p.vel.y -= 9.81 * dt
    const step = p.vel.length() * dt
    _d.copy(p.vel).normalize()
    const excl = p.owner === 'player' ? X.player.body : undefined
    const hit = P.raycast(p.pos, _d, step, excl, (c) => {
      const o = P.owners.get(c.handle)
      if (!o) return true
      if (o.kind === 'actor') {
        const a = o.ref as Actor
        if (a === p.src) return false
        if (p.owner === 'enemy') return a.kind === 'companion' || (a.kind === 'npc' && !a.hostile)
        return a.kind !== 'companion'
      }
      if (o.kind === 'player') return p.owner === 'enemy'
      return true
    })
    if (hit) {
      p.pos.copy(hit.point)
      resolveHit(p, hit)
      killProjectile(i)
      continue
    }
    p.pos.addScaledVector(_d, step)
    p.mesh.position.copy(p.pos)
    if (p.kind === 'bullet') p.mesh.lookAt(_v.copy(p.pos).add(p.vel))
    if (p.life <= 0 || p.pos.y < -300) killProjectile(i)
  }
}

export function killProjectile(i: number) {
  const p = X.projectiles[i]
  X.scene.remove(p.mesh)
  X.projectiles.splice(i, 1)
}
