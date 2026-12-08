import type { AudioManager } from '../manager'
import type { GainFactory } from './types'
export function initWind(this: AudioManager, mk: GainFactory) {
  const c = this.ctx
  const wg = mk(0)
  const wn = c.createBufferSource()
  wn.buffer = this.noiseBuf
  wn.loop = true
  this.windFilter = c.createBiquadFilter()
  this.windFilter.type = 'bandpass'
  this.windFilter.frequency.value = 420
  this.windFilter.Q.value = 0.5
  wn.connect(this.windFilter)
  this.windFilter.connect(wg)
  wg.connect(this.amb)
  wn.start()
  this.g.wind = wg
}
