import type { AudioManager } from '../manager'
export function playPickup(this: AudioManager, o: GainNode) {
  this.synthesis.tone(o, 700, 1100, 0.08, 0.1, 'triangle')
}
