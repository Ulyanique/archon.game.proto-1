/**
 * Аэродинамика самолёта: чистые функции без Rapier. Сила и момент в мировых координатах,
 * скорость — относительно воздуха (ветра нет). Сваливание: подъёмная сила падает за критическим углом атаки.
 */
import * as THREE from 'three'
import { AIR } from './config'

export interface AirplaneControls {
  /** Газ 0..1. */
  throttle: number
  /** Руль высоты −1..1 (вверх +, нос вверх). */
  elevator: number
  /** Элероны −1..1 (крен вправо +). */
  aileron: number
  /** Руль направления −1..1 (вправо +). */
  rudder: number
}

/** Угол атаки, рад: положительный, когда набегающий поток идёт снизу (нос выше траектории). */
export function angleOfAttack(vBody: THREE.Vector3): number {
  return Math.atan2(-vBody.y, Math.max(1e-6, vBody.z))
}

/** Коэффициент подъёмной силы: линейно до сваливания, за ним спадает и не уходит ниже 0.3·clMax. */
export function liftCoefficient(alpha: number): number {
  const a = Math.abs(alpha)
  if (a <= AIR.stallAlpha) return Math.sign(alpha) * Math.min(AIR.clMax, AIR.clAlpha * a)
  const over = Math.min(1, (a - AIR.stallAlpha) / 0.3)
  const cl = AIR.clMax * (1 - 0.7 * over)
  return Math.sign(alpha) * cl
}

export function dragCoefficient(cl: number): number {
  return AIR.cd0 + AIR.inducedK * cl * cl
}

/**
 * Сила и момент в мировых координатах. `v` — скорость тела, `q` — ориентация тела, `ctrl` — управление.
 * Момент — в локальных осях тела (вокруг X — тангаж, Y — рыскание, Z — крен), затем переводится в мир.
 */
export function airplaneAero(v: THREE.Vector3, q: THREE.Quaternion, ctrl: AirplaneControls) {
  const force = new THREE.Vector3()
  const torque = new THREE.Vector3()
  const V = v.length()
  // Тяга вдоль оси корпуса.
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(q)
  const thrust = Math.max(0, Math.min(1, ctrl.throttle)) * AIR.maxThrust
  force.addScaledVector(fwd, thrust)
  if (V < 1e-3) return { force, torque }
  const vBody = v.clone().applyQuaternion(q.clone().invert())
  const alpha = angleOfAttack(vBody)
  const cl = liftCoefficient(alpha)
  const cd = dragCoefficient(cl)
  const qbar = 0.5 * AIR.rho * V * V
  const S = AIR.wingArea
  // Подъёмная сила: перпендикулярно скорости, в плоскости корпуса.
  const vhat = v.clone().divideScalar(V)
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q)
  const liftDir = up.clone().addScaledVector(vhat, -up.dot(vhat))
  if (liftDir.lengthSq() > 1e-9) {
    liftDir.normalize()
    force.addScaledVector(liftDir, qbar * S * cl)
  }
  // Сопротивление: против скорости.
  force.addScaledVector(vhat, -qbar * S * cd)
  // Моменты (локальные): тангаж — руль высоты и восстановление, рыскание — руль направления, крен — элероны.
  const qS = qbar * S
  const pitch = -qS * AIR.chord * AIR.elevator * Math.max(-1, Math.min(1, ctrl.elevator)) + qS * AIR.chord * AIR.pitchStability * alpha
  const yaw = qS * AIR.span * AIR.rudder * Math.max(-1, Math.min(1, ctrl.rudder))
  const roll = -qS * AIR.span * AIR.aileron * Math.max(-1, Math.min(1, ctrl.aileron))
  const local = new THREE.Vector3(pitch, yaw, roll)
  torque.copy(local.applyQuaternion(q))
  return { force, torque }
}
