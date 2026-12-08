import type { AudioManager } from '../manager'
export function playClick(this: AudioManager, o: GainNode) {
  this.synthesis.tone(o, 1400, 1100, 0.04, 0.12, 'square')
}
