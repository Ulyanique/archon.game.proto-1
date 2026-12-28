import * as THREE from 'three'
import { Physics } from '../../physics'
import { helicopterPhysics } from './physics'
import { HELIPAD } from './config'
import { heightAt } from '../../terrain/height'
import type { HelicopterControls } from './physics'

/** Вертолёт в мире без сцены: тело, управление и позы для плавной отрисовки. */
export class Helicopter {
  readonly physics
  occupied = false
  /** Поза на начало шага и после него — для отрисовки между шагами физики. */
  private prev = new THREE.Vector3()
  private prevQ = new THREE.Quaternion()
  private current = new THREE.Vector3()
  private currentQ = new THREE.Quaternion()

  constructor(phys: Physics) {
    const y = heightAt(HELIPAD.x, HELIPAD.z) + HELIPAD.clearance
    this.physics = helicopterPhysics(phys, HELIPAD.x, y, HELIPAD.z, HELIPAD.yaw)
    this.snapshot()
    this.prev.copy(this.current)
    this.prevQ.copy(this.currentQ)
  }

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

  localSeat(seat: readonly [number, number, number]): THREE.Vector3 {
    return new THREE.Vector3(...seat).applyQuaternion(this.currentQ).add(this.current)
  }

  renderPose(group: THREE.Object3D, alpha: number) {
    group.position.lerpVectors(this.prev, this.current, alpha)
    group.quaternion.slerpQuaternions(this.prevQ, this.currentQ, alpha)
  }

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

  get controls(): HelicopterControls {
    return this.physics.ctrl
  }

  dispose() {
    this.physics.dispose()
  }
}

