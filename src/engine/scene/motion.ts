import * as THREE from 'three'
import type { MotionSavedState, MotionTrackSavedState } from './save-state'
import type { ObjectView } from './view'
import type { Vec3 } from './types'

const RAD = Math.PI / 180
interface Track { from: THREE.Vector3; to: THREE.Vector3; time: number; seconds: number; ease: boolean }
const smooth = (t: number) => t * t * (3 - 2 * t)
const value = (track: Track, out: THREE.Vector3) => { const t = track.seconds > 0 ? Math.min(1, track.time / track.seconds) : 1; return out.lerpVectors(track.from, track.to, track.ease ? smooth(t) : t) }
const toTrackSaved = (t: Track | null): MotionTrackSavedState | null => (t ? { from: [t.from.x, t.from.y, t.from.z], to: [t.to.x, t.to.y, t.to.z], time: t.time, seconds: t.seconds, ease: t.ease } : null)
const fromTrackSaved = (t: MotionTrackSavedState | null): Track | null => (t ? { from: new THREE.Vector3(...t.from), to: new THREE.Vector3(...t.to), time: t.time, seconds: t.seconds, ease: t.ease } : null)

/** Анимация одного объекта: смещение и поворот отсчитываются от места, где объект стоит в редакторе. */
export class ObjectMotion {
  private readonly basePosition: THREE.Vector3
  private readonly baseRotation: THREE.Quaternion
  private readonly offset = new THREE.Vector3()
  private readonly angle = new THREE.Vector3()
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ')
  private readonly turn = new THREE.Quaternion()
  private move: Track | null = null
  private spin: Track | null = null
  constructor(readonly view: ObjectView) { this.basePosition = view.root.position.clone(); this.baseRotation = view.root.quaternion.clone() }
  moveTo(offset: Vec3, seconds: number, ease: boolean) { this.move = { from: this.offset.clone(), to: new THREE.Vector3(...offset), time: 0, seconds, ease } }
  rotateTo(degrees: Vec3, seconds: number, ease: boolean) { this.spin = { from: this.angle.clone(), to: new THREE.Vector3(...degrees), time: 0, seconds, ease } }
  /** @returns изменилось ли положение на этом шаге. */
  step(dt: number): boolean {
    if (!this.move && !this.spin) return false
    if (this.move) { this.move.time += dt; value(this.move, this.offset); if (this.move.time >= this.move.seconds) this.move = null }
    if (this.spin) { this.spin.time += dt; value(this.spin, this.angle); if (this.spin.time >= this.spin.seconds) this.spin = null }
    this.applyPose()
    return true
  }
  private applyPose() {
    this.view.root.position.copy(this.basePosition).add(this.offset)
    this.view.root.quaternion.copy(this.baseRotation).multiply(this.turn.setFromEuler(this.euler.set(this.angle.x * RAD, this.angle.y * RAD, this.angle.z * RAD, 'YXZ')))
  }
  saveState(): MotionSavedState {
    return { offset: [this.offset.x, this.offset.y, this.offset.z], angle: [this.angle.x, this.angle.y, this.angle.z], move: toTrackSaved(this.move), spin: toTrackSaved(this.spin) }
  }
  restoreState(saved: MotionSavedState) {
    this.offset.set(...saved.offset)
    this.angle.set(...saved.angle)
    this.move = fromTrackSaved(saved.move)
    this.spin = fromTrackSaved(saved.spin)
    this.applyPose()
  }
}
