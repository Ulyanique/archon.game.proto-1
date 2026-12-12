import type { AudioManager } from '../manager'
import { trackOneShot } from './voice-lifecycle'
export function AudioManagerNoise(
  this: AudioManager,
  dest: AudioNode,
  dur: number,
  f: number,
  q: number,
  gain: number,
  type: BiquadFilterType = 'bandpass',
  t0 = 0,
): void {
  const c = this.ctx
  const s = c.createBufferSource()
  s.buffer = this.noiseBuf
  s.playbackRate.value = 0.8 + Math.random() * 0.4
  const fl = c.createBiquadFilter()
  fl.type = type
  fl.frequency.value = f
  fl.Q.value = q
  const g = c.createGain()
  const t = c.currentTime + t0
  g.gain.setValueAtTime(gain, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(fl)
  fl.connect(g)
  g.connect(dest)
  trackOneShot(dest, s, [fl, g])
  s.start(t, Math.random())
  s.stop(t + dur + 0.05)
}
