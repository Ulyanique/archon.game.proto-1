import type { AnimClip, Pose } from './types'

export function clipPose(c: AnimClip, phase: number, time: number, reloadT: number, fireT: number): Pose {
  const swing = Math.sin(phase)
  const base: Pose = { legSwing: 0, armSwing: 0, lean: 0, bob: 0, reload: reloadT, recoil: fireT / 0.12, knee: 0, roll: 0 }
  // Колено сгибается только когда нога идёт назад (swing<0): так фаза совпадает с переносом веса.
  const kneeOf = (swing: number, amp: number) => Math.max(0, -swing) * amp
  const roll = Math.cos(phase) * 0.02
  switch (c) {
    case 'death':
      return { ...base, lean: -1.4, knee: 0.5, roll: 0 }
    case 'hit':
      return { ...base, lean: -0.18, recoil: 0.15, knee: 0.18 }
    case 'aim':
      return { ...base, lean: 0.06, bob: Math.sin(time * 1.6) * 0.008, knee: 0.1 }
    case 'fire':
      return { ...base, lean: -0.04, recoil: 1, bob: Math.sin(time * 1.6) * 0.008, knee: 0.12 }
    case 'reload':
      return { ...base, lean: 0.12, reload: reloadT, knee: 0.14 }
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
      return { ...base, bob: Math.sin(time * 1.1) * 0.006 }
  }
}
