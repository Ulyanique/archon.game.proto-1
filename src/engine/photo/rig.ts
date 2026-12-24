import * as THREE from 'three'
import { X } from '../ctx'
import { Input } from '../player/input'
import { photo, PHOTO_START, usePhoto } from './state'

/** Дальше от игрока камера не улетает: снимок не должен заменять разведку. */
export const LEASH = 14
const GAP = 0.3
const PITCH = Math.PI / 2 - 0.03

const solid = (collider: import('../physics').RAPIER.Collider) => !collider.isSensor() && X.phys.owners.get(collider.handle)?.kind !== 'player'

/** Свободная камера фоторежима. Мир стоит на паузе, игрока она не двигает. */
export class PhotoRig {
  private readonly pos = new THREE.Vector3()
  private readonly home = new THREE.Vector3()
  private readonly speed = new THREE.Vector3()
  private readonly wish = new THREE.Vector3()
  private readonly step = new THREE.Vector3()
  private yaw = 0
  private pitch = 0
  private save: ((blob: Blob | null) => void) | null = null

  start() {
    const { camera } = X, euler = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ')
    this.pos.copy(camera.position)
    this.home.copy(camera.position)
    this.speed.set(0, 0, 0)
    this.yaw = euler.y
    this.pitch = euler.x
    Input.keys.clear()
    usePhoto.setState({ ...PHOTO_START, on: true, fov: Math.round(camera.fov) })
  }
  stop() {
    this.save = null
    Input.keys.clear()
    usePhoto.setState({ ...PHOTO_START })
  }
  /** Поворот перетаскиванием, пиксели. Чем уже обзор, тем тоньше ход. */
  look(dx: number, dy: number) {
    const rate = 0.0042 * (photo().fov / 60)
    this.yaw += dx * rate
    this.pitch = Math.max(-PITCH, Math.min(PITCH, this.pitch + dy * rate))
  }
  /** Наводит резкость на то, что под курсором. Координаты −1…1. */
  focusAt(x: number, y: number) {
    const ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2(x, y), X.camera)
    const hit = X.phys.raycast(ray.ray.origin, ray.ray.direction, 120, undefined, solid)
    // Размытие считает глубину вдоль оси камеры, а не длину луча.
    const depth = hit ? hit.dist * ray.ray.direction.dot(X.camera.getWorldDirection(this.step)) : 60
    usePhoto.setState({ focus: Math.round(Math.max(0.5, Math.min(60, depth)) * 10) / 10 })
  }
  /** После обычной камеры игрока. */
  place(camera: THREE.PerspectiveCamera, dt: number) {
    const state = photo()
    if (!state.on) return
    this.fly(dt)
    camera.position.copy(this.pos)
    camera.rotation.set(this.pitch, this.yaw, (state.roll * Math.PI) / 180, 'YXZ')
    if (camera.fov === state.fov) return
    camera.fov = state.fov
    camera.updateProjectionMatrix()
  }
  shoot(done: (blob: Blob | null) => void) { this.save = done }
  /** Сразу после отрисовки, пока буфер кадра ещё цел. */
  finish(canvas: HTMLCanvasElement) {
    const { save } = this
    if (!save) return
    this.save = null
    canvas.toBlob(save, 'image/png')
  }

  private fly(dt: number) {
    const { keys, pad } = Input, held = (...codes: string[]) => (codes.some((code) => keys.has(code)) ? 1 : 0)
    const side = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft') + pad.mx
    const ahead = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown') - pad.mz
    const rise = held('KeyE', 'Space') - held('KeyQ', 'ControlLeft')
    const pace = held('ShiftLeft', 'ShiftRight') ? 7 : 2.4
    const flat = Math.cos(this.pitch)
    this.wish.set(
      -Math.sin(this.yaw) * flat * ahead + Math.cos(this.yaw) * side,
      Math.sin(this.pitch) * ahead + rise,
      -Math.cos(this.yaw) * flat * ahead - Math.sin(this.yaw) * side,
    )
    if (this.wish.lengthSq() > 1) this.wish.normalize()
    this.speed.lerp(this.wish.multiplyScalar(pace), Math.min(1, dt * 8))
    this.step.copy(this.speed).multiplyScalar(dt)
    // Две попытки: упёрлись в стену — скользим вдоль неё, упёрлись снова — стоим.
    for (let i = 0; i < 2; i++) {
      const length = this.step.length()
      if (length < 1e-5) return
      const direction = this.step.clone().divideScalar(length)
      const hit = X.phys.raycast(this.pos, direction, length + GAP, undefined, solid)
      if (!hit) {
        this.pos.add(this.step)
        const away = this.pos.clone().sub(this.home)
        if (away.length() > LEASH) this.pos.copy(this.home).add(away.setLength(LEASH))
        return
      }
      this.step.addScaledVector(hit.normal, -this.step.dot(hit.normal))
    }
  }
}
