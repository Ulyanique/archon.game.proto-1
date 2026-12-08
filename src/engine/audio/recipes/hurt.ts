import type { AudioManager } from '../manager'
export function playHurt(this: AudioManager, o: GainNode) {
  this.synthesis.tone(o, 160, 70, 0.25, 0.4, 'sawtooth')
  this.synthesis.noise(o, 0.2, 400, 1, 0.3)
}
