import * as THREE from 'three'
import { Physics } from '../../physics'
import { restoreVehicleMotion, saveVehicleMotion } from '../motion'
import { berth } from '../../harbor/layout'
import { SUB } from './config'
import { submarinePhysics } from './physics'
import { validSubmarineSave, type SubmarineSave } from './save'

/** Начальное сохранение: у гавани, на уровне моря, нос по берегу, без балласта (всплывает). */
export function initialSubmarineSave(): SubmarineSave {
  const b = berth()
  const half = Math.sin(b.yaw / 2)
  return {
    pos: [b.x, b.y, b.z],
    rotation: [0, half, 0, Math.cos(b.yaw / 2)],
    ballast: 0,
    occupied: false,
  }
}

/** Ввод на кадр: тяга, руль, рули глубины (−1..1) и кнопки балласта (+1 — набрать, −1 — продуть). */
export interface SubmarineInput {
  throttle: number
  steer: number
  planes: number
  ballast: -1 | 0 | 1
}

/** Подлодка в мире без зависимости от сцены: тело, силы воды, управление и сохранение. */
export class Submarine {
  readonly physics
  ballast: number
  occupied: boolean
  /** Поза на начало шага и после него — для плавной отрисовки между шагами физики. */
  private prev = new THREE.Vector3()
  private prevQ = new THREE.Quaternion()
  private current = new THREE.Vector3()
  private currentQ = new THREE.Quaternion()

  constructor(
    phys: Physics,
    save: SubmarineSave,
    levelAt: (x: number, z: number) => number,
  ) {
    this.physics = submarinePhysics(
      phys,
      { radius: SUB.radius, length: SUB.length, mass: SUB.dryMass, ballastMass: SUB.ballastMass },
      save.pos[0],
      save.pos[1],
      save.pos[2],
      0,
      levelAt,
    )
    this.physics.body.setRotation({ x: save.rotation[0], y: save.rotation[1], z: save.rotation[2], w: save.rotation[3] }, true)
    restoreVehicleMotion(this.physics.body, save)
    this.ballast = save.ballast
    this.occupied = save.occupied
    this.snapshot()
    this.prev.copy(this.current)
    this.prevQ.copy(this.currentQ)
    this.physics.ctrl.ballast = save.ballast
  }

  /** Запоминает позу тела: вызывается перед каждым шагом физики. */
  private snapshot() {
    const p = this.physics.body.translation(), q = this.physics.body.rotation()
    this.current.set(p.x, p.y, p.z)
    this.currentQ.set(q.x, q.y, q.z, q.w)
  }

  /** Шаг физики с сохранением предыдущей позы для интерполяции. */
  step() {
    this.prev.copy(this.current)
    this.prevQ.copy(this.currentQ)
    this.physics.step()
    this.snapshot()
  }

  /** Мировая точка в системе корпуса (текущая поза). */
  localSeat(seat: readonly [number, number, number]): THREE.Vector3 {
    return new THREE.Vector3(...seat).applyQuaternion(this.currentQ).add(this.current)
  }

  /** Поза модели в момент alpha между двумя последними шагами. */
  renderPose(group: THREE.Object3D, alpha: number) {
    group.position.lerpVectors(this.prev, this.current, alpha)
    group.quaternion.slerpQuaternions(this.prevQ, this.currentQ, alpha)
  }

  /** Объект для `placeVehicleCamera`: поза и заглушка yaw. */
  cameraRig() {
    const self = this
    return {
      prev: this.prev,
      current: this.current,
      prevQ: this.prevQ,
      currentQ: this.currentQ,
      physics: { body: this.physics.body },
      cameraMode: 'chase' as const,
      yaw() {
        const f = new THREE.Vector3(0, 0, 1).applyQuaternion(self.currentQ)
        return Math.atan2(f.x, f.z)
      },
    }
  }

  /** Ввод на кадр. Балласт меняется со скоростью SUB.ballastRate в секунду. */
  control(input: SubmarineInput, dt: number) {
    const c = this.physics.ctrl
    c.throttle = Math.max(-1, Math.min(1, input.throttle))
    c.steer = Math.max(-1, Math.min(1, input.steer))
    c.planes = Math.max(-1, Math.min(1, input.planes))
    this.ballast = Math.max(0, Math.min(1, this.ballast + input.ballast * SUB.ballastRate * dt))
    c.ballast = this.ballast
  }

  save(): SubmarineSave {
    const p = this.physics.body.translation(), q = this.physics.body.rotation()
    return {
      pos: [p.x, p.y, p.z],
      rotation: [q.x, q.y, q.z, q.w],
      ballast: this.ballast,
      occupied: this.occupied,
      ...saveVehicleMotion(this.physics.body),
    }
  }

  dispose() {
    this.physics.dispose()
  }
}

export { validSubmarineSave }
