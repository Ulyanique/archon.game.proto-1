import type { AudioManager } from '../manager'
export function playOk(this: AudioManager, o: GainNode) {
  this.synthesis.tone(o, 600, 1200, 0.15, 0.15, 'triangle')
  this.synthesis.tone(o, 900, 1800, 0.15, 0.1, 'triangle', 0.1)
}
