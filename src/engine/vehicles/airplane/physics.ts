/**
 * Тело самолёта в Rapier: коллайдер корпуса, аэродинамика из `aero.ts` (силы и моменты в каждом шаге).
 * Ветра нет; земля — обычные коллайдеры мира (шасси не моделируются, корпус касается полосы).
 */
import * as THREE from 'three'
import { Physics, RAPIER } from '../../physics'
import { AIR } from './config'
import { airplaneAero, type AirplaneControls } from './aero'

export function airplanePhysics(phys: Physics, x: number, y: number, z: number, yaw: number) {
  const q0 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
  const body = phys.world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setRotation({ x: q0.x, y: q0.y, z: q0.z, w: q0.w })
      .setCcdEnabled(true)
      .setLinearDamping(0)
      // Угловое демпфирование заменяет демпфирование тангажа и крена аэродинамикой.
      .setAngularDamping(1.2),
  )
  // Фюзеляж несёт всю массу; колёса — шары без массы. Корпус не касается полосы плоским низом:
  // иначе нос не поднять (хвост упирается в землю). Колёса катятся, трение почти нулевое.
  const mat = (c: RAPIER.ColliderDesc) => c.setFriction(0).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
  const [hx, hy, hz] = AIR.fuselageHalf
  phys.own(
    phys.world.createCollider(mat(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(0, AIR.fuselageY, 0).setMass(AIR.mass)), body),
    { kind: 'vehicle', part: 'airplane' },
  )
  for (const g of [AIR.gear.mainLeft, AIR.gear.mainRight, AIR.gear.nose]) {
    phys.own(
      phys.world.createCollider(mat(RAPIER.ColliderDesc.ball(AIR.wheelRadius).setTranslation(g[0], g[1], g[2]).setDensity(0)), body),
      { kind: 'vehicle', part: 'airplane' },
    )
  }
  body.recomputeMassPropertiesFromColliders()

  const ctrl: AirplaneControls = { throttle: 0, elevator: 0, aileron: 0, rudder: 0 }
  function step() {
    const rot = body.rotation()
    const q = new THREE.Quaternion(rot.x, rot.y, rot.z, rot.w)
    const l = body.linvel()
    const { force, torque } = airplaneAero(new THREE.Vector3(l.x, l.y, l.z), q, ctrl)
    body.resetForces(false)
    body.resetTorques(false)
    body.addForce({ x: force.x, y: force.y, z: force.z }, true)
    body.addTorque({ x: torque.x, y: torque.y, z: torque.z }, true)
  }
  return {
    body,
    ctrl,
    step,
    /** Скорость воздуха относительно тела, м/с. */
    airspeed: () => {
      const l = body.linvel()
      return Math.hypot(l.x, l.y, l.z)
    },
    dispose: () => phys.removeBody(body),
  }
}
