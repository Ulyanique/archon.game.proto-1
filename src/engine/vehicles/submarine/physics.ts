/**
 * Тело подлодки в Rapier: цилиндрический коллайдер корпуса и силы воды из `hull-forces.ts`.
 * Силы считаются в каждом шаге по текущей позе тела; коллайдер даёт только массу и контакты.
 * Уровень воды передаётся функцией (штиль или штиль + волна), течение не учитывается.
 */
import * as THREE from 'three'
import { Physics, RAPIER } from '../../physics'
import { hullCylinder, hullWaterLoad, type HullMesh } from './hull-forces'

export interface SubmarineSpec {
  /** Радиус корпуса, м. */
  radius: number
  /** Длина корпуса, м (вдоль оси Z тела). */
  length: number
  /** Полная масса, кг. */
  mass: number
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
  phys.own(phys.world.createCollider(hullCollider, body), { kind: 'vehicle', part: 'submarine' })
  body.recomputeMassPropertiesFromColliders()

  const mesh: HullMesh = hullCylinder(spec.radius, spec.length, 24)
  let load = { force: [0, 0, 0] as [number, number, number], torque: [0, 0, 0] as [number, number, number] }

  function step() {
    const p = body.translation(), q = body.rotation()
    load = hullWaterLoad(mesh, [p.x, p.y, p.z], [q.x, q.y, q.z, q.w], levelAt)
    body.resetForces(false)
    body.resetTorques(false)
    body.addForce({ x: load.force[0], y: load.force[1], z: load.force[2] }, true)
    body.addTorque({ x: load.torque[0], y: load.torque[1], z: load.torque[2] }, true)
  }

  return {
    body,
    step,
    get buoyancy() {
      return load.force[1]
    },
    dispose: () => phys.removeBody(body),
  }
}
