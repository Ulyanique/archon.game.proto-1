import type { AudioManager } from '../manager'
/** Чужой голос на другом конце линии: слоги без слов, узкая полоса и щелчок соединения. */
export function playMurmur(this: AudioManager, o: GainNode) {
  const pitch = 95 + Math.random() * 110
  this.synthesis.noise(o, 1.35, 2100, 0.7, 0.022)
  this.synthesis.noise(o, 0.03, 3200, 2, 0.12)
  let at = 0.08
  while (at < 1.15) {
    const length = 0.06 + Math.random() * 0.11, tone = pitch * (0.9 + Math.random() * 0.25), vowel = [620, 880, 1150, 1500][Math.floor(Math.random() * 4)]
    this.synthesis.tone(o, tone * 4, tone * 3.7, length, 0.018, 'sawtooth', at)
    this.synthesis.noise(o, length, vowel, 7, 0.16, 'bandpass', at)
    at += length + 0.02 + (Math.random() < 0.2 ? 0.14 : 0.03)
  }
}
