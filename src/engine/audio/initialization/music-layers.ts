import type { AudioManager } from '../manager'
import type { GainFactory } from './types'
export function initMusicLayers(this: AudioManager, mk: GainFactory) {
  const c = this.ctx
  // постоянные слои
  const layer = (name: string, freqs: number[], type: OscillatorType, lp: number, detune = 0) => {
    const g = mk(0)
    const f = c.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = lp
    f.connect(g)
    g.connect(this.music)
    freqs.forEach((fr, i) => {
      const o = c.createOscillator()
      o.type = type
      o.frequency.value = fr
      o.detune.value = detune * (i % 2 ? 1 : -1)
      o.connect(f)
      o.start()
    })
    this.g[name] = g
  }
  layer('drone', [41.2, 41.5, 82.4], 'sawtooth', 160, 6)
  layer('pad', [164.8, 196, 246.9, 123.5], 'triangle', 700, 4)
  layer('arch', [55, 58.3, 110.7, 2200], 'sawtooth', 900, 12)
  layer('sub', [36, 36.3], 'sine', 120)
}
