import type { AudioManager } from '../manager'
export function playReload(this: AudioManager, o: GainNode) {
  this.synthesis.noise(o, 0.05, 2200, 3, 0.2)
  this.synthesis.tone(o, 500, 300, 0.1, 0.12, 'square', 0.35)
  this.synthesis.noise(o, 0.05, 1800, 3, 0.25, 'bandpass', 0.7)
}
