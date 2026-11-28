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
    const mix = (x: number, y: number) => y + (x - y) * k
    return {
      legSwing: mix(a.legSwing, b.legSwing),
      armSwing: mix(a.armSwing, b.armSwing),
      lean: mix(a.lean, b.lean),
      bob: mix(a.bob, b.bob),
      reload: a.reload,
      recoil: a.recoil,
      knee: mix(a.knee, b.knee),
      roll: mix(a.roll, b.roll),
    }
  }

  private poseOf(c: AnimClip): Pose {
    const swing = Math.sin(this.phase)
    const base: Pose = { legSwing: 0, armSwing: 0, lean: 0, bob: 0, reload: this.reloadT, recoil: this.fireT / 0.12, knee: 0, roll: 0 }
    // Колено сгибается только когда нога идёт назад (swing<0): так фаза совпадает с переносом веса.
    const kneeOf = (swing: number, amp: number) => Math.max(0, -swing) * amp
    const roll = Math.cos(this.phase) * 0.02
    switch (c) {
      case 'death':
        return { ...base, lean: -1.4, knee: 0.5, roll: 0 }
      case 'hit':
        return { ...base, lean: -0.18, recoil: 0.15, knee: 0.18 }
      case 'aim':
        return { ...base, lean: 0.06, bob: Math.sin(this.time * 1.6) * 0.008, knee: 0.1 }
      case 'fire':
        return { ...base, lean: -0.04, recoil: 1, bob: Math.sin(this.time * 1.6) * 0.008, knee: 0.12 }
      case 'reload':
        return { ...base, lean: 0.12, reload: this.reloadT, knee: 0.14 }
      case 'walk':
        return {
          ...base,
          legSwing: swing * 0.7,
          armSwing: -swing * 0.55,
          bob: Math.abs(swing) * 0.04,
          knee: kneeOf(swing, 0.55),
          roll: roll * 0.6,
        }
      case 'run':
        return {
          ...base,
          legSwing: swing * 0.95,
          armSwing: -swing * 0.8,
          lean: 0.16,
          bob: Math.abs(swing) * 0.06,
          knee: kneeOf(swing, 0.95),
          roll,
        }
      default:
        return { ...base, bob: Math.sin(this.time * 1.1) * 0.006 }
    }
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
