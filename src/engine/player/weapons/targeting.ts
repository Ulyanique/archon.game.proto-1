import * as THREE from 'three'
import { skillNow } from '../../../game/logic'
import { G } from '../../../game/store'
import type { Actor } from '../../actors'
import { X } from '../../ctx'
import { camForward } from '../body'
import { _f, _o, _t } from '../vectors'
import { currentWeapon } from './current'

// ───── стрельба и оружие ─────
export const AIM_PARTS = { head: 0.9, torso: 0.62, arms: 0.62, legs: 0.22 }

export const PART_DIFF = { head: 2.2, torso: 1, arms: 1.7, legs: 1.5 }

export function tacticalTarget(): { actor: Actor; point: THREE.Vector3; chance: number; dist: number } | null {
  const cam = X.camera.position
  camForward(_f)
  let best: Actor | null = null
  let bd = 0.985
  for (const a of X.actors) {
    if (a.dead || a.kind === 'companion' || (a.kind === 'npc' && !a.hostile)) continue
    _t.set(a.pos.x, a.pos.y + a.height * 0.6, a.pos.z).sub(cam)
    const d = _t.length()
    if (d > 90) continue
    const dot = _f.dot(_t.divideScalar(d))
    if (dot > bd && X.phys.los(cam, _o.set(a.pos.x, a.pos.y + a.height * 0.6, a.pos.z))) {
      best = a
      bd = dot
    }
  }
  if (!best) return null
  const part = G().aimPart
  const point = new THREE.Vector3(best.pos.x, best.pos.y + best.height * AIM_PARTS[part], best.pos.z)
  if (part === 'arms') ((point.x += 0.3 * Math.cos(best.yaw)), (point.z -= 0.3 * Math.sin(best.yaw)))
  const dist = cam.distanceTo(point)
  const w = currentWeapon()
  const skill = skillNow(w.skill)
  const chance = Math.max(0.05, Math.min(0.97, 1 - dist * 0.0045 * PART_DIFF[part] * (1.5 - skill / 120) - (part === 'head' ? 0.08 : 0)))
  return { actor: best, point, chance, dist }
}
