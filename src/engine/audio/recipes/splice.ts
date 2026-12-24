import type { AudioManager } from '../manager'
/** Склейка плёнки: короткая перемотка и тишина вместо слов. */
export function playSplice(this: AudioManager, o: GainNode) {
  this.synthesis.tone(o, 420, 2600, 0.16, 0.05, 'triangle')
  this.synthesis.noise(o, 0.16, 3600, 1.4, 0.09)
  this.synthesis.noise(o, 0.02, 900, 1, 0.3, 'bandpass', 0.2)
  this.synthesis.noise(o, 0.26, 700, 0.5, 0.03, 'lowpass', 0.22)
}
