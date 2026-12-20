import type { AudioManager } from '../manager'
export function initNoiseBuffer(this: AudioManager) {
  const c = this.ctx
  // шум
  const len = c.sampleRate * 2
  this.noiseBuf = c.createBuffer(1, len, c.sampleRate)
  const d = this.noiseBuf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
}
