import * as THREE from 'three'
import type { ActorModel } from '../models'
import { FIGURE } from '../models/actors/parts/figure'
import { reach } from './reach'

const READY = { at: new THREE.Vector3(-0.1, 1.12, 0.27), pitch: 0.42, yaw: 0.5 }, AIM = { at: new THREE.Vector3(-0.125, 1.31, 0.29), pitch: 0, yaw: 0 }
const GRIP_POLE = new THREE.Vector3(-0.75, -1, -0.35), FORE_POLE = new THREE.Vector3(0.55, -1, 0.1)
/** Где на оружии лежит вторая рука: дальше цевьё, но до него должна хватить длина руки. */
const FORE = [0.42, 0.36, 0.3, 0.24, 0.19] as const
/** Кости сходятся в середине ладони, а не на запястье. */
const PALM = FIGURE.foreArm - 0.005
/** Подсумок на поясе, откуда берут магазин. */
const POUCH = new THREE.Vector3(0.12, 1.03, 0.2)
const target = new THREE.Vector3(), turn = new THREE.Euler()

/**
 * Двуручный хват: оружие ставится в осях тела, обе руки тянутся к нему. `aim` — от опущенного (0) до вскинутого (1),
 * `kick` толкает оружие назад и вверх, `load` опускает ствол, а вторую руку уводит к поясу за магазином.
 */
export function holdWeapon(m: ActorModel, aim: number, kick: number, load: number) {
  const { gun, arms, elbows } = m
  if (!gun || !elbows || arms.length < 2) return
  gun.position.lerpVectors(READY.at, AIM.at, aim)
  gun.position.y -= load * 0.07
  gun.position.z -= kick * 0.05
  turn.set(READY.pitch * (1 - aim) - kick * 0.09 + load * 0.35, READY.yaw * (1 - aim) + load * 0.25, load * -0.3)
  gun.quaternion.setFromEuler(turn)
  reach(arms[0]!, elbows[0]!, gun.position, FIGURE.upperArm, PALM, GRIP_POLE)
  const span = FIGURE.upperArm + PALM - 0.02
  for (const along of FORE) {
    target.set(0, 0.075, along).applyQuaternion(gun.quaternion).add(gun.position)
    if (target.distanceTo(arms[1]!.position) < span) break
  }
  if (load > 0) target.lerp(POUCH, Math.sin(Math.min(1, load) * Math.PI) * 0.8)
  reach(arms[1]!, elbows[1]!, target, FIGURE.upperArm, PALM, FORE_POLE)
}
