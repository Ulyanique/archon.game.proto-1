import type { AudioManager } from '../manager'
import type { GainFactory } from './types'
export function initRouting(this: AudioManager, mk: GainFactory) {
  const c = this.ctx
  this.master = mk(0.8)
  this.music = mk(0.7)
  this.sfxBus = mk(0.8)
  this.amb = mk(0.7)
  this.voice = mk(0.8)
  const comp = c.createDynamicsCompressor()
  comp.threshold.value = -14
  comp.ratio.value = 6
  this.music.connect(this.master)
  this.sfxBus.connect(this.master)
  this.amb.connect(this.master)
  this.voice.connect(this.master)
  this.master.connect(comp)
  comp.connect(c.destination)
}
