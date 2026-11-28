import type { AudioManager } from '../manager'
export function playCraft(this: AudioManager, o: GainNode) {
  this.synthesis.noise(o, 0.1, 1200, 2, 0.25)
  this.synthesis.tone(o, 300, 600, 0.2, 0.15, 'square')
}
