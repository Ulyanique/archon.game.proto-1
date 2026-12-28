/**
 * Тело вертолёта в Rapier. Силы считаются в каждом шаге по текущей позе тела:
 * тяга несущего винта — вдоль оси диска (наклон от циклического шага) и приложена во втулке,
 * поэтому наклон даёт момент сам; реактивный момент и педали — по оси Y тела; сопротивление — квадратичное.
 * Земля — обычные коллайдеры мира. Эффект земли и вихревое кольцо не моделируются.
 */
import * as THREE from 'three'
import { Physics, RAPIER } from '../../physics'
import { HELI, G } from './config'

export interface HelicopterControls {
  /** Коллектив 0..1: общий шаг, даёт тягу. */
  collective: number
  /** Циклический шаг по крену −1..1 (вправо +). */
  cyclicRoll: number
  /** Циклический шаг по тангажу −1..1 (вперёд +). */
  cyclicPitch: number
  /** Педали −1..1 (вправо +). */
  pedal: number
}

export function helicopterPhysics(phys: Physics, x: number, y: number, z: number, yaw: number) {
  const q0 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
  const body = phys.world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setRotation({ x: q0.x, y: q0.y, z: q0.z, w: q0.w })
      .setCcdEnabled(true)
      .setLinearDamping(0)
      // Угловое демпфирование заменяет гироскопию и аэродинамику хвоста: без него вертолёт качается дольше минуты.
      .setAngularDamping(1.6),
  )
  const [hx, hy, hz] = HELI.half
  phys.own(
    phys.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setMass(HELI.mass), body),
    { kind: 'vehicle', part: 'helicopter' },
  )
  body.recomputeMassPropertiesFromColliders()

  const ctrl: HelicopterControls = { collective: 0, cyclicRoll: 0, cyclicPitch: 0, pedal: 0 }
  /** Фактический коллектив: догоняет команду с ограниченной скоростью. */
  let collectiveNow = 0
  const dt = 1 / 60

  function step() {
    const d = Math.max(0, Math.min(1, ctrl.collective))
    collectiveNow += Math.max(-HELI.collectiveRate * dt, Math.min(HELI.collectiveRate * dt, d - collectiveNow))
    const rot = body.rotation()
    const q = new THREE.Quaternion(rot.x, rot.y, rot.z, rot.w)
    const v = body.linvel()
    body.resetForces(false)
    body.resetTorques(false)

    // Тяга: диск наклонён циклическим шагом; тяга вдоль оси диска, приложена во втулке.
    const T = collectiveNow * HELI.maxThrust
    const tiltX = Math.max(-1, Math.min(1, ctrl.cyclicRoll)) * HELI.maxTilt
    const tiltZ = Math.max(-1, Math.min(1, ctrl.cyclicPitch)) * HELI.maxTilt
    const disk = new THREE.Vector3(Math.sin(tiltX), 1, Math.sin(tiltZ)).normalize()
    const thrustDir = disk.applyQuaternion(q)
    const hub = new THREE.Vector3(0, HELI.hubHeight, 0).applyQuaternion(q)
    // Сила в центре масс и момент r × F от втулки: явно, без зависимости от соглашения addForceAtPoint.
    const F = thrustDir.clone().multiplyScalar(T)
    body.addForce({ x: F.x, y: F.y, z: F.z }, true)
    const M = hub.clone().cross(F)
    body.addTorque({ x: M.x, y: M.y, z: M.z }, true)

    // Атрибут: стабилизатор возвращает корпус к вертикали, момент ∝ угол отклонения от неё.
    const upW = new THREE.Vector3(0, 1, 0).applyQuaternion(q)
    const tilt = Math.acos(Math.max(-1, Math.min(1, upW.y)))
    if (tilt > 1e-6) {
      const axis = new THREE.Vector3().crossVectors(upW, new THREE.Vector3(0, 1, 0)).normalize()
      const m = HELI.attitudeStiffness * tilt // Поворот вокруг up × Y переводит вертикаль к Y: момент положительный.
      body.addTorque({ x: axis.x * m, y: axis.y * m, z: axis.z * m }, true)
    }

    // Момент по оси Y тела: реактивный момент несущего винта компенсируется автоматически (удержание курса),
    // педали добавляют поворот поверх. Без компенсации корпус раскручивало бы при любом шаге.
    const yawAxis = new THREE.Vector3(0, 1, 0).applyQuaternion(q)
    const trim = collectiveNow * HELI.reactionTorque
    const pedal = Math.max(-1, Math.min(1, ctrl.pedal)) * HELI.pedalTorque
    const yaw = trim + pedal
    body.addTorque({ x: yawAxis.x * yaw, y: yawAxis.y * yaw, z: yawAxis.z * yaw }, true)

    // Сопротивление воздуха: горизонталь — квадратичное, F = −k·|v|·v.
    const sh = Math.hypot(v.x, v.z)
    const k = -HELI.drag * sh
    // Вертикаль: индуцированный поток несущего винта гасит подъём и спуск (постоянная времени ≈ 2 с).
    // Линейное демпфирование Rapier здесь дало бы 20 с и медленное сползание при зависании.
    body.addForce({ x: k * v.x, y: -HELI.verticalDamping * v.y, z: k * v.z }, true)
  }

  return {
    body,
    ctrl,
    step,
    /** Фактический коллектив (после ограничения скорости). */
    collective: () => collectiveNow,
    /** Вес, Н, для расчётов в тестах и HUD. */
    weight: HELI.mass * G,
    dispose: () => phys.removeBody(body),
  }
}
