import type { AudioManager } from '../manager'
export function AudioManagerSchedule(this: AudioManager): void {
  if (!this.ready || this.ctx.state !== 'running') return
  const c = this.ctx
  const s = this.state
  const stepLen = 60 / 72 / 4
  while (this.nextT < c.currentTime + 0.25) {
    const t = this.nextT - c.currentTime
    const k = this.step16 % 32
    const level = s.combat ? 2 : s.threat > 0.15 ? 1 : 0
    if (level >= 1) {
      if (level === 2 && [0, 6, 10, 16, 22, 27].includes(k)) {
        this.synthesis.tone(this.music, 90, 36, 0.35, 0.55, 'sine', t)
        this.synthesis.noise(this.music, 0.05, 140, 1, 0.3, 'lowpass', t)
      }
      if (level === 2 && [4, 12, 20, 28, 29].includes(k)) {
        this.synthesis.noise(this.music, 0.18, 1800, 1.5, 0.22, 'bandpass', t)
        this.synthesis.tone(this.music, 190, 110, 0.12, 0.12, 'square', t)
      }
      if (level === 2 && k % 2 === 1 && Math.sin(k * 7.3) > -0.2) this.synthesis.noise(this.music, 0.03, 7000, 1, 0.06, 'highpass', t)
      if (level === 2 && [3, 19].includes(k)) this.synthesis.tone(this.music, 880, 880, 0.6, 0.04, 'triangle', t)
      if ([0, 8, 16, 24].includes(k))
        this.synthesis.tone(
          this.music,
          [41.2, 41.2, 49, 36.7][(k / 8) | 0],
          [41.2, 41.2, 49, 36.7][(k / 8) | 0] * 0.98,
          1.6,
          level === 2 ? 0.35 : 0.2,
          'sawtooth',
          t,
        )
    }
    this.step16++
    this.nextT += stepLen
  }
}
