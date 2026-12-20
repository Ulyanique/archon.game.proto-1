import type { AudioManager } from '../manager'
import type { GainFactory } from './types'
export function initMetal(this: AudioManager, mk: GainFactory) {
  const c = this.ctx
  // металл: узкий резонанс на высокой частоте, «звон кузни» просыпается случайно
  const mg = mk(0)
  const mn = c.createBufferSource()
  mn.buffer = this.noiseBuf
  mn.loop = true
  const mf = c.createBiquadFilter()
  mf.type = 'bandpass'
  mf.frequency.value = 2400
  mf.Q.value = 8
  mn.connect(mf)
  mf.connect(mg)
  mg.connect(this.amb)
  mn.start()
  this.g.metal = mg
}
