import type { AudioState } from '../levels'
import type { AudioManager } from '../manager'
export function updateVillage(this: AudioManager, dt: number, st: AudioState, inSet: boolean) {
  // редкие бытовые звуки: молот, скрип, дальний разговор — «сцена живёт», пока игрок стоит
  if (inSet && !st.combat && !st.indoor) {
    this.villageT -= dt
    if (this.villageT <= 0) {
      this.villageT = 7 + Math.random() * 14
      const r = Math.random()
      if (r < 0.45) {
        this.synthesis.tone(this.amb, 880 + Math.random() * 500, 620, 0.28, 0.055, 'triangle', 0.02)
        this.synthesis.noise(this.amb, 0.05, 2600, 4, 0.05, 'bandpass', 0.02)
      } else if (r < 0.75) {
        this.synthesis.noise(this.amb, 0.16, 900, 1.4, 0.05, 'lowpass', 0.05)
      } else {
        this.synthesis.tone(this.amb, 214, 196, 0.5, 0.03, 'sine', 0.01)
        this.synthesis.tone(this.amb, 320, 300, 0.45, 0.02, 'triangle', 0.12)
      }
    }
  }
}
