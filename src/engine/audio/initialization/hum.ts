import type { AudioManager } from '../manager'
import type { GainFactory } from './types'
export function initHum(this: AudioManager, mk: GainFactory) {
  const c = this.ctx
  const hg = mk(0)
  const ho = c.createOscillator()
  ho.frequency.value = 50
  const ho2 = c.createOscillator()
  ho2.type = 'square'
  ho2.frequency.value = 100.3
  const hf = c.createBiquadFilter()
  hf.type = 'lowpass'
  hf.frequency.value = 240
  ho.connect(hf)
  ho2.connect(hf)
  hf.connect(hg)
  hg.connect(this.amb)
  ho.start()
  ho2.start()
  this.g.hum = hg
}
