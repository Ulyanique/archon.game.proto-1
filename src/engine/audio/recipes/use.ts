import type { AudioManager } from '../manager'
export function playUse(this: AudioManager, o: GainNode) {
  this.synthesis.tone(o, 500, 900, 0.12, 0.15, 'triangle')
}
