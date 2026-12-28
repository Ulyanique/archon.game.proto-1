import * as THREE from 'three'
import { bus, hasPerk } from '../../game/logic'
import { calcDamage, derived, type BodyPart } from '../../game/rules'
import { G } from '../../game/store'
import type { Actor } from '../actors'
import { audio } from '../audio'
import { impactKind } from '../surfaces/contact'
import type { Projectile, Prop } from '../ctx'
import { X, flashLight, sparks } from '../ctx'
import { damagePlayer } from './damage'
import { impulseProp } from './impulse'
import { damagePropHealth } from '../interact/prop-parts/durability'
import { breakProp } from './prop-break'
import { _w } from './resources'

export function partOf(a: Actor, point: THREE.Vector3): BodyPart {
  const h = (point.y - a.pos.y) / a.height
  const k = a.def?.kind
  if (k === 'drone') return point.y > a.pos.y + a.height * 0.5 ? 'weak' : 'torso'
  if (k === 'turret') return h > 0.7 ? 'weak' : 'torso'
  if (k === 'beast') return h > 0.78 ? 'head' : h < 0.35 ? 'legs' : 'torso'
  const machine = !!a.def?.machine || a.npc?.robot
  if (h > 0.84) return machine ? 'weak' : 'head'
  if (h < 0.45) return 'legs'
  const dx = point.x - a.pos.x,
    dz = point.z - a.pos.z
  const side = Math.abs(dx * Math.cos(a.yaw) - dz * Math.sin(a.yaw))
  return side > 0.3 * a.scale ? 'arms' : 'torso'
}

export function resolveHit(p: Projectile, hit: NonNullable<ReturnType<typeof X.phys.raycast>>) {
  const o = hit.owner
  const dir = _w.copy(p.vel).normalize()
  if (o?.kind === 'actor') {
    const a = o.ref as Actor
    let part = partOf(a, hit.point)
    if (p.aimedPart && p.owner === 'player') part = p.aimedPart as BodyPart
    let dmg = p.dmg
    const s = G()
    let crit = false
    if (p.owner === 'player') {
      if (Math.random() < derived(s.character).critChance + (part === 'head' ? 0.12 : 0)) crit = true
      if (a.def?.machine && hasPerk('roboexpert')) dmg *= 1.5
      if (part === 'head' && hasPerk('sniper')) dmg *= 1.5
      if (a.unaware() && X.player.crouch) dmg *= hasPerk('ghost') ? 3 : 2
    }
    const dr = (a.def?.dr ?? 0) + (a.kind === 'companion' ? 3 : 0)
    const final = calcDamage(dmg, part, dr, crit)
    a.hit(final, part, hit.point, dir, p.owner, crit, p.mass * p.vel.length())
    if (p.owner === 'player') bus.emit('hitmarker', a.dead, crit, final)
    audio.impact(hit.point, impactKind(o))
    sparks(hit.point, hit.normal, a.def?.machine ? 0xffb050 : 0xaa2020, 4, 3)
  } else if (o?.kind === 'player') {
    damagePlayer(p.dmg, p.pos)
  } else if (o?.kind === 'prop') {
    const pr = o.ref as Prop
    impulseProp(pr, dir, p.mass * p.vel.length() * 10, hit.point)
    pr.hp -= pr.explosive ? p.dmg : 0
    if (pr.explosive && pr.hp <= 0 && !pr.dead) pr.fuse = 0.05
    const broken = damagePropHealth(pr, p.dmg)
    if (broken) breakProp(pr, hit.point, hit.normal)
    else {
      audio.impact(hit.point, impactKind(o))
      sparks(hit.point, hit.normal, 0xffd080, 4, 3)
    }
  } else {
    sparks(hit.point, hit.normal, 0xffc880, 6, 4)
    audio.impact(hit.point, impactKind(o))
    if (p.kind === 'bolt')
      flashLight(
        hit.point,
        new THREE.Color(p.mesh.material instanceof THREE.MeshBasicMaterial ? p.mesh.material.color : 0xffffff).getHex(),
        2,
        0.2,
      )
  }
}
