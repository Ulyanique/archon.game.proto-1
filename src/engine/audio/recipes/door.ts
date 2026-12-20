import type { AudioManager } from '../manager'
export function playDoor(this: AudioManager, o: GainNode) {
  this.synthesis.tone(o, 70, 55, 0.9, 0.35, 'sawtooth')
  this.synthesis.noise(o, 0.8, 200, 0.6, 0.2, 'lowpass')
}
