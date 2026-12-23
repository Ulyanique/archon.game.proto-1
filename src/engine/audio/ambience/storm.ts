import type { AudioState } from '../levels'
import type { AudioManager } from '../manager'

/** Sparse filtered-noise gusts give the procedural storm a tactile outdoor presence. */
export function updateStorm(this: AudioManager, dt: number, st: AudioState): void {
  const intensity = Math.max(0, Math.min(1, st.storm ?? 0))
  if (st.indoor || intensity < 0.2) {
    this.stormGustT = 3
    return
  }

  this.stormGustT -= dt
  if (this.stormGustT <= 0) {
    this.stormGustT = 5 + Math.random() * 7
    const gain = 0.012 + intensity * 0.018
    this.synthesis.noise(this.amb, 1.8 + Math.random() * 1.2, 420 + Math.random() * 260, 0.55, gain, 'lowpass')
  }
}
