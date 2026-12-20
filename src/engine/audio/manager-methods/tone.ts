import type { AudioManager } from '../manager'
import { trackOneShot } from './voice-lifecycle'
export function AudioManagerTone(
  this: AudioManager,
  dest: AudioNode,
  f0: number,
  f1: number,
  dur: number,
  gain: number,
  type: OscillatorType = 'sine',
  t0 = 0,
): void {
  const c = this.ctx
  const o = c.createOscillator()
  o.type = type
  const t = c.currentTime + t0
  o.frequency.setValueAtTime(f0, t)
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur)
  const g = c.createGain()
  g.gain.setValueAtTime(gain, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g)
  g.connect(dest)
  trackOneShot(dest, o, [g])
  o.start(t)
  o.stop(t + dur + 0.05)
}
