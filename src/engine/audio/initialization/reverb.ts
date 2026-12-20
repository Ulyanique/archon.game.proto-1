import type { AudioManager } from '../manager'
import type { GainFactory } from './types'
export function initReverb(this: AudioManager, mk: GainFactory) {
  const c = this.ctx
  // реверб
  const rl = c.sampleRate * 2.4
  const ir = c.createBuffer(2, rl, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const dd = ir.getChannelData(ch)
    for (let i = 0; i < rl; i++) dd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 2.6)
  }
  this.reverb = c.createConvolver()
  this.reverb.buffer = ir
  this.revSend = mk(0.5)
  this.revSend.connect(this.reverb)
  this.reverb.connect(this.sfxBus)
}
