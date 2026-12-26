/**
 * Тело подлодки в Rapier: цилиндрический коллайдер корпуса и силы воды из `hull-forces.ts`.
 * Силы считаются в каждом шаге по текущей позе тела; коллайдер даёт только массу и контакты.
 * Уровень воды передаётся функцией (штиль или штиль + волна), течение не учитывается.
 */
import * as THREE from 'three'
import { Physics, RAPIER } from '../../physics'
import { hullCylinder, hullWaterLoad, rotate, type HullMesh } from './hull-forces'
import { SUB } from './config'

export interface SubmarineSpec {
  /** Радиус корпуса, м. */
  radius: number
  /** Длина корпуса, м (вдоль оси Z тела). */
  length: number
  /** Сухая масса (без балласта), кг. */
  mass: number
  /** Полная масса балласта, кг. По умолчанию балласта нет. */
  ballastMass?: number
}

export function submarinePhysics(
  phys: Physics,
  spec: SubmarineSpec,
  x: number,
  y: number,
  z: number,
  yaw: number,
  levelAt: (x: number, z: number) => number,
) {
  const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
  const body = phys.world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setRotation({ x: rotation.x, y: rotation.y, z: rotation.z, w: rotation.w })
      .setCcdEnabled(true)
      // Демпфирование заменяет присоединённую массу и сопротивление воды: при 0.3 качка по высоте затухает
      // на ~0.04 за период и не успевает сойти за минуту. 1.5 даёт затухание ~0.2 (тест садится за 20 с).
      .setLinearDamping(1.5)
      .setAngularDamping(2),
  )
  // Цилиндр Rapier стоит по оси Y: поворачиваем на 90° вокруг X, чтобы ось легла на Z корпуса.
  const toZ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)
  const hullCollider = RAPIER.ColliderDesc.cylinder(spec.length / 2, spec.radius)
    .setRotation({ x: toZ.x, y: toZ.y, z: toZ.z, w: toZ.w })
    .setMass(spec.mass)
  const collider = phys.own(phys.world.createCollider(hullCollider, body), { kind: 'vehicle', part: 'submarine' })
  body.recomputeMassPropertiesFromColliders()
  const dryMass = spec.mass
  const ballastMass = spec.ballastMass ?? 0
  // Момент инерции поперёк оси корпуса (тангаж и рыскание): m(3R² + L²)/12.
  const inertia = (spec.mass * (3 * spec.radius * spec.radius + spec.length * spec.length)) / 12
  const kp = 0.64 * inertia, kd = 0.8 * inertia
  /** Управление: throttle −1..1, steer −1..1, planes −1..1 (положительно — нос вниз), ballast 0..1. */
  const ctrl = { throttle: 0, steer: 0, planes: 0, ballast: 0 }
  let ballast = -1
  function setBallast(b: number) {
    const v = Math.max(0, Math.min(1, b))
    if (v === ballast) return
    ballast = v
    collider.setMass(dryMass + ballastMass * v)
    body.recomputeMassPropertiesFromColliders()
  }
  setBallast(ctrl.ballast)

  const mesh: HullMesh = hullCylinder(spec.radius, spec.length, 24)
  let load = { force: [0, 0, 0] as [number, number, number], torque: [0, 0, 0] as [number, number, number] }

  function step() {
    const p = body.translation(), q = body.rotation()
    load = hullWaterLoad(mesh, [p.x, p.y, p.z], [q.x, q.y, q.z, q.w], levelAt)
    body.resetForces(false)
    body.resetTorques(false)
    body.addForce({ x: load.force[0], y: load.force[1], z: load.force[2] }, true)
    body.addTorque({ x: load.torque[0], y: load.torque[1], z: load.torque[2] }, true)
    applyControls(q)
  }

  function applyControls(q: { x: number; y: number; z: number; w: number }) {
    setBallast(ctrl.ballast)
    const quat: [number, number, number, number] = [q.x, q.y, q.z, q.w]
    const forward = rotate(quat, [0, 0, 1])
    const pitchDown = -Math.asin(Math.max(-1, Math.min(1, forward[1])))
    const w = body.angvel()
    // Тяга вдоль корпуса.
    body.addForce({ x: forward[0] * ctrl.throttle * SUB.thrust, y: forward[1] * ctrl.throttle * SUB.thrust, z: forward[2] * ctrl.throttle * SUB.thrust }, true)
    // Рули глубины: ПД-регулятор к целевому углу; момент по X (положительно — нос вниз).
    const target = ctrl.planes * SUB.planeAngle
    const localWx = rotate(quat, [1, 0, 0])
    const pitchRate = w.x * localWx[0] + w.y * localWx[1] + w.z * localWx[2]
    const pitchTorque = kp * (target - pitchDown) - kd * pitchRate
    body.addTorque({ x: localWx[0] * pitchTorque, y: localWx[1] * pitchTorque, z: localWx[2] * pitchTorque }, true)
    // Руль направления: момент по Y, относительно собственной инерции.
    const localWy = rotate(quat, [0, 1, 0])
    const yawTorque = ctrl.steer * SUB.rudder * inertia
    body.addTorque({ x: localWy[0] * yawTorque, y: localWy[1] * yawTorque, z: localWy[2] * yawTorque }, true)
  }

  return {
    body,
    ctrl,
    setBallast,
    step,
    get buoyancy() {
      return load.force[1]
    },
    dispose: () => phys.removeBody(body),
  }
}
