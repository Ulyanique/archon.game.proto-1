import type { AudioManager } from '../manager'
export function AudioManagerSfx(this: AudioManager, name: string): void {
  if (!this.ready) return
  const o = this.sfxBus
  switch (name) {
    case 'hurt':
      this.synthesis.tone(o, 160, 70, 0.25, 0.4, 'sawtooth')
      this.synthesis.noise(o, 0.2, 400, 1, 0.3)
      break
    case 'step':
      this.footstep('dust')
      break
    case 'click':
      this.synthesis.tone(o, 1400, 1100, 0.04, 0.12, 'square')
      break
    case 'dry':
      this.synthesis.tone(o, 300, 200, 0.05, 0.2, 'square')
      break
    case 'reload':
      this.synthesis.noise(o, 0.05, 2200, 3, 0.2)
      this.synthesis.tone(o, 500, 300, 0.1, 0.12, 'square', 0.35)
      this.synthesis.noise(o, 0.05, 1800, 3, 0.25, 'bandpass', 0.7)
      break
    case 'use':
      this.synthesis.tone(o, 500, 900, 0.12, 0.15, 'triangle')
      break
    case 'coin':
      this.synthesis.tone(o, 1500, 2400, 0.1, 0.12, 'triangle')
      this.synthesis.tone(o, 2000, 3200, 0.1, 0.1, 'triangle', 0.07)
      break
    case 'craft':
      this.synthesis.noise(o, 0.1, 1200, 2, 0.25)
      this.synthesis.tone(o, 300, 600, 0.2, 0.15, 'square')
      break
    case 'door':
      this.synthesis.tone(o, 70, 55, 0.9, 0.35, 'sawtooth')
      this.synthesis.noise(o, 0.8, 200, 0.6, 0.2, 'lowpass')
      break
    case 'pickup':
      this.synthesis.tone(o, 700, 1100, 0.08, 0.1, 'triangle')
      break
    case 'term':
      this.synthesis.tone(o, 2000, 2400, 0.05, 0.08, 'square')
      break
    case 'ok':
      this.synthesis.tone(o, 600, 1200, 0.15, 0.15, 'triangle')
      this.synthesis.tone(o, 900, 1800, 0.15, 0.1, 'triangle', 0.1)
      break
    case 'bad':
      this.synthesis.tone(o, 300, 120, 0.3, 0.2, 'sawtooth')
      break
    case 'hit':
      this.synthesis.tone(o, 1800, 1200, 0.05, 0.18, 'square')
      break
    case 'level':
      ;[0, 1, 2].forEach((i) => this.synthesis.tone(o, 400 * Math.pow(1.5, i), 400 * Math.pow(1.5, i), 0.4, 0.12, 'triangle', i * 0.12))
      break
    case 'alarm':
      for (let i = 0; i < 3; i++) this.synthesis.tone(o, 900, 600, 0.3, 0.2, 'square', i * 0.35)
      break
  }
}
