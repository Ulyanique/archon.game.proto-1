import { blendPoses } from './blend'
import { clipPose } from './clip-pose'
import { BLEND_TIME, pickClip } from './clips'
import { type AnimClip, type AnimInput, type Pose } from './types'

export class AnimStateMachine {
  clip: AnimClip = 'idle'
  /** предыдущий клип и прогресс перехода 0..1 (1 — переход закончен) */
  from: AnimClip = 'idle'
  blend = 1
  time = 0
  /** фаза шага, накапливается по пройденному расстоянию */
  phase = 0
  private fireT = 0
  private reloadT = 0
  /** выстрел — импульс: клип fire держится 0.12 с и спадает сам */
  private fireImpulse = 0

  triggerFire() {
    this.fireImpulse = 0.12
  }

  update(dt: number, i: AnimInput): AnimClip {
    // импульс выстрела живёт внутри автомата: вызывающему не нужно помнить о нём кадр
    const next = pickClip(this.fireImpulse > 0 ? { ...i, firing: true } : i)
    if (next !== this.clip) {
      // возврат в тот же клип в пределах перехода не сбрасывает фазу — иначе дёргается
      this.from = this.clip
      this.clip = next
      this.blend = 0
    }
    this.time += dt
    this.blend = Math.min(1, this.blend + dt / BLEND_TIME)
    this.fireImpulse = Math.max(0, this.fireImpulse - dt)
    this.fireT = i.firing || this.fireImpulse > 0 ? 0.12 : Math.max(0, this.fireT - dt)
    this.reloadT = i.reloading ? Math.min(1, this.reloadT + dt * 2.2) : Math.max(0, this.reloadT - dt * 3)
    // фаза шага зависит от реального перемещения: медленный шаг — медленная анимация
    this.phase += i.speed * dt * (this.clip === 'run' ? 1.85 : 2.2)
    return this.clip
  }

  /** Поза для текущего клипа с учётом перехода от предыдущего. */
  pose(): Pose {
    const a = this.poseOf(this.clip),
      b = this.poseOf(this.from)
    const k = this.blend
    return blendPoses(a, b, k)
  }

  private poseOf(c: AnimClip): Pose {
    return clipPose(c, this.phase, this.time, this.reloadT, this.fireT)
  }

  reset() {
    this.clip = this.from = 'idle'
    this.blend = 1
    this.time = 0
    this.phase = 0
    this.fireT = 0
    this.reloadT = 0
    this.fireImpulse = 0
  }
}
