import type { AudioManager } from '../manager'
export function playCoin(this: AudioManager, o: GainNode) {
  this.synthesis.tone(o, 1500, 2400, 0.1, 0.12, 'triangle')
  this.synthesis.tone(o, 2000, 3200, 0.1, 0.1, 'triangle', 0.07)
}
