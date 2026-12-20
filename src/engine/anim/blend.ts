import type { Pose } from './types'

// reload/recoil принадлежат текущему клипу, а не интерполируются.
export function blendPoses(a: Pose, b: Pose, k: number): Pose {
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
