import type { AudioManager } from '../manager'
export function playHit(this: AudioManager, o: GainNode) {
  this.synthesis.tone(o, 1800, 1200, 0.05, 0.18, 'square')
}
