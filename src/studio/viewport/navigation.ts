import * as THREE from 'three'

const KEYS: Record<string, [number, number, number]> = { KeyW: [0, 0, -1], KeyS: [0, 0, 1], KeyA: [-1, 0, 0], KeyD: [1, 0, 0], KeyE: [0, 1, 0], KeyQ: [0, -1, 0] }

/** Камера как в Unreal и Blender сразу: ПКМ + WASD — полёт, средняя кнопка или Alt — вращение, Shift — сдвиг. */
export class Navigation {
  readonly target = new THREE.Vector3(0, 1, 0)
  private readonly spherical = new THREE.Spherical()
  private mode: 'orbit' | 'pan' | 'fly' | null = null
  private readonly held = new Set<string>()
  private speed = 6
  private flight: { position: THREE.Vector3; target: THREE.Vector3; time: number; fromPosition: THREE.Vector3; fromTarget: THREE.Vector3 } | null = null
  private moved = false
  private readonly cleanup: (() => void)[] = []

  constructor(private readonly camera: THREE.PerspectiveCamera, private readonly element: HTMLElement, private readonly invalidate: () => void) {
    camera.lookAt(this.target)
    const on = <K extends keyof HTMLElementEventMap>(type: K, handler: (event: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) => { element.addEventListener(type, handler, options); this.cleanup.push(() => element.removeEventListener(type, handler, options)) }
    on('pointerdown', this.down)
    on('pointermove', this.move)
    on('pointerup', this.up)
    on('pointercancel', this.up)
    on('wheel', this.wheel, { passive: false })
    on('contextmenu', (event) => event.preventDefault())
    const key = (event: KeyboardEvent) => { if (event.type === 'keyup') this.held.delete(event.code); else if (this.mode === 'fly' && KEYS[event.code]) { this.held.add(event.code); event.preventDefault(); event.stopPropagation() } }
    const blur = () => { this.held.clear(); this.mode = null }
    window.addEventListener('keydown', key, true); window.addEventListener('keyup', key, true); window.addEventListener('blur', blur)
    this.cleanup.push(() => { window.removeEventListener('keydown', key, true); window.removeEventListener('keyup', key, true); window.removeEventListener('blur', blur) })
  }
  get active() { return this.mode !== null }
  /** Правая кнопка без движения — это контекстный клик, а не поворот камеры. */
  get dragged() { return this.moved }

  private down = (event: PointerEvent) => {
    const orbit = event.button === 1 || (event.button === 0 && event.altKey)
    if (!orbit && event.button !== 2) return
    this.mode = event.button === 2 ? 'fly' : event.shiftKey ? 'pan' : 'orbit'
    this.moved = false
    this.flight = null
    this.element.setPointerCapture(event.pointerId)
    event.preventDefault()
  }
  private up = (event: PointerEvent) => { if (!this.mode) return; this.mode = null; this.held.clear(); if (this.element.hasPointerCapture(event.pointerId)) this.element.releasePointerCapture(event.pointerId) }
  private move = (event: PointerEvent) => {
    if (!this.mode) return
    const dx = event.movementX, dy = event.movementY
    if (dx || dy) this.moved = true
    if (this.mode === 'pan') this.pan(dx, dy)
    else if (this.mode === 'orbit') {
      this.spherical.setFromVector3(this.camera.position.clone().sub(this.target))
      this.spherical.theta -= dx * 0.006
      this.spherical.phi = THREE.MathUtils.clamp(this.spherical.phi - dy * 0.006, 0.02, Math.PI - 0.02)
      this.camera.position.setFromSpherical(this.spherical).add(this.target)
      this.camera.lookAt(this.target)
    } else {
      const euler = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ')
      euler.y -= dx * 0.0032
      euler.x = THREE.MathUtils.clamp(euler.x - dy * 0.0032, -1.55, 1.55)
      this.camera.quaternion.setFromEuler(euler)
      this.retarget()
    }
    this.invalidate()
  }
  private retarget() { const distance = THREE.MathUtils.clamp(this.camera.position.distanceTo(this.target), 1, 60); this.target.copy(this.camera.position).addScaledVector(this.camera.getWorldDirection(new THREE.Vector3()), distance) }
  private pan(dx: number, dy: number) {
    const scale = (2 * this.camera.position.distanceTo(this.target) * Math.tan((this.camera.fov * Math.PI) / 360)) / this.element.clientHeight
    const shift = new THREE.Vector3(-dx * scale, dy * scale, 0).applyQuaternion(this.camera.quaternion)
    this.camera.position.add(shift); this.target.add(shift)
  }
  private wheel = (event: WheelEvent) => {
    event.preventDefault()
    this.flight = null
    if (this.mode === 'fly') { this.speed = THREE.MathUtils.clamp(this.speed * (event.deltaY > 0 ? 0.85 : 1.18), 0.5, 120); return }
    if (event.shiftKey && !event.ctrlKey) this.pan(-event.deltaX || -event.deltaY, 0)
    else {
      const offset = this.camera.position.clone().sub(this.target), factor = Math.exp(THREE.MathUtils.clamp(event.deltaY, -160, 160) * 0.0016)
      const distance = offset.length() * factor
      // У самой цели приближение превращается в движение вперёд: камера не упирается в точку.
      if (distance < 0.6) { const forward = this.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(0.25); if (event.deltaY < 0) { this.camera.position.add(forward); this.target.add(forward) } else this.camera.position.sub(forward) } else this.camera.position.copy(this.target).add(offset.multiplyScalar(Math.min(4000, distance) / offset.length()))
    }
    this.invalidate()
  }
  focus(center: THREE.Vector3, radius: number) {
    const distance = Math.max(1.2, radius) / Math.sin((this.camera.fov * Math.PI) / 360) * 1.15
    const direction = this.camera.position.clone().sub(this.target).normalize()
    this.flight = { position: center.clone().addScaledVector(direction, distance), target: center.clone(), time: 0, fromPosition: this.camera.position.clone(), fromTarget: this.target.clone() }
  }
  look(direction: THREE.Vector3) {
    const distance = this.camera.position.distanceTo(this.target)
    this.flight = { position: this.target.clone().addScaledVector(direction, distance), target: this.target.clone(), time: 0, fromPosition: this.camera.position.clone(), fromTarget: this.target.clone() }
  }
  /** @returns нужны ли ещё кадры. */
  update(dt: number): boolean {
    if (this.flight) {
      this.flight.time = Math.min(1, this.flight.time + dt * 4.5)
      const t = 1 - (1 - this.flight.time) ** 3
      this.camera.position.lerpVectors(this.flight.fromPosition, this.flight.position, t)
      this.target.lerpVectors(this.flight.fromTarget, this.flight.target, t)
      this.camera.lookAt(this.target)
      if (this.flight.time >= 1) this.flight = null
      return true
    }
    if (this.mode !== 'fly' || !this.held.size) return false
    const step = new THREE.Vector3()
    for (const code of this.held) { const [x, y, z] = KEYS[code]; step.x += x; step.z += z; step.y += y }
    const lift = step.y
    step.y = 0
    step.applyQuaternion(this.camera.quaternion)
    step.y += lift
    step.multiplyScalar(this.speed * dt)
    this.camera.position.add(step); this.target.add(step)
    return true
  }
  dispose() { for (const clean of this.cleanup) clean() }
}
