import type { AudioManager } from '../manager'
export function playLevel(this: AudioManager, o: GainNode) {
  ;[0, 1, 2].forEach((i) => this.synthesis.tone(o, 400 * Math.pow(1.5, i), 400 * Math.pow(1.5, i), 0.4, 0.12, 'triangle', i * 0.12))
}
