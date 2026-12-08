import type { AudioManager } from '../manager'
export function playDry(this: AudioManager, o: GainNode) {
  this.synthesis.tone(o, 300, 200, 0.05, 0.2, 'square')
}
