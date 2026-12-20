import type { AudioManager } from '../manager'
export function playBad(this: AudioManager, o: GainNode) {
  this.synthesis.tone(o, 300, 120, 0.3, 0.2, 'sawtooth')
}
