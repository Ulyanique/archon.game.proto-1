import type { AudioState } from '../levels'
import type { AudioManager } from '../manager'
export function updateGeiger(this: AudioManager, dt: number, st: AudioState) {
  // счётчик Гейгера
  if (st.rad > 0.08) {
    this.geigerT -= dt
    if (this.geigerT < 0) {
      this.geigerT = (0.5 - st.rad * 0.4) * (0.3 + Math.random() * 1.4)
      this.synthesis.noise(this.sfxBus, 0.015, 3500, 2, 0.35, 'highpass')
    }
  }
}
