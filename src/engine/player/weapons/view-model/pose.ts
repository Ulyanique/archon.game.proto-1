import type { WeaponDef } from '../../../../game/data'
import { G } from '../../../../game/store'
import { X, type PlayerState } from '../../../ctx'
import { motionPrefs } from '../../../motion-prefs'
import { vmPos } from './state'
import { VM_TUNE } from './tuning'
export function viewModelPose(P: PlayerState, w: WeaponDef, dt: number) {
  const aim = P.aiming && w.type !== 'melee' && w.type !== 'throw'
  const t = X.now
  const still = G().settings.noShake || motionPrefs.reduced
  const bob = still ? 0 : P.moving ? Math.sin(P.legT * 1.0) * (P.sprint ? 0.02 : 0.01) : Math.sin(t * 1.2) * 0.002
  // 0.44 м от камеры: пистолет занимает ~1/4 высоты кадра, кисть не «наезжает» на прицел
  const [hx, hy, hz] = VM_TUNE.hip,
    [ax, ay, az] = VM_TUNE.aim
  const tx = aim ? ax : hx,
    ty = aim ? ay : hy,
    tz = aim ? az : hz
  vmPos.set(tx + bob * 0.8, ty + Math.abs(bob) * 0.7, tz + P.recoil * 0.06)
  P.swap = Math.max(0, P.swap - dt * 3.2)
  vmPos.y -= P.swap * 0.35
  let rotX = -P.recoil * 0.12 + P.swap * 0.6,
    rotZ = 0
  if (P.reload > 0) {
    const k = 1 - P.reload / P.reloadTotal
    vmPos.y -= Math.sin(k * Math.PI) * 0.2
    rotX += Math.sin(k * Math.PI) * 0.5
    rotZ = Math.sin(k * Math.PI) * 0.4
  }
  if (P.sprint && P.moving && !aim) {
    rotX += 0.25
    vmPos.x -= 0.05
    rotZ -= 0.2
  }
  if (w.type === 'melee' && P.swing > 0) {
    const k = 1 - P.swing / 0.3
    vmPos.x -= Math.sin(k * Math.PI) * 0.25
    vmPos.z -= Math.sin(k * Math.PI) * 0.3
    rotX += -Math.sin(k * Math.PI) * 1.0
    rotZ += Math.sin(k * Math.PI) * 0.8
  }
  P.swing = Math.max(0, P.swing - dt)
  return { rotX, rotZ }
}
