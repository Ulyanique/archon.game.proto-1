import type { AudioManager } from '../manager'
export function playTerm(this: AudioManager, o: GainNode) {
  this.synthesis.tone(o, 2000, 2400, 0.05, 0.08, 'square')
}
