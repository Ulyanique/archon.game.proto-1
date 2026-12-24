import type { AudioState } from '../levels'
import type { AudioManager } from '../manager'
import { X } from '../../ctx'
import { roarLevel, stormRoar } from './storm-roar'

/** Sparse filtered-noise gusts give the procedural storm a tactile outdoor presence. */
export function updateStorm(this: AudioManager, dt: number, st: AudioState): void {
  updateRoar.call(this, st)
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

/** Голос появляется вместе с бурей и освобождается, когда она ушла. */
function updateRoar(this: AudioManager, st: AudioState) {
  const level = roarLevel(st.stormBearing, st.indoor)
  if (!this.stormRoar && level.gain <= 0) return
  this.stormRoar ??= stormRoar(this.ctx, this.amb, this.noiseBuf)
  if (this.stormRoar.update(level, st.stormBearing, X.camera.position)) return
  this.stormRoar.dispose()
  this.stormRoar = undefined
}
