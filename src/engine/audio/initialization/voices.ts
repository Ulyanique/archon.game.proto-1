import type { AudioManager } from '../manager'
import type { GainFactory } from './types'
export function initVoices(this: AudioManager, mk: GainFactory) {
  const c = this.ctx
  // ── «живое поселение»: тихий говор, удары молота, скрип металла ──
  // Гул голосов — отфильтрованный шум с медленной модуляцией: узнаваемый «гомон толпы» без сэмплов.
  const vg = mk(0)
  const vn = c.createBufferSource()
  vn.buffer = this.noiseBuf
  vn.loop = true
  const vf = c.createBiquadFilter()
  vf.type = 'bandpass'
  vf.frequency.value = 620
  vf.Q.value = 1.1
  const vf2 = c.createBiquadFilter()
  vf2.type = 'lowpass'
  vf2.frequency.value = 1400
  vn.connect(vf)
  vf.connect(vf2)
  vf2.connect(vg)
  vg.connect(this.amb)
  vn.start()
  this.g.voices = vg
  this.voicesFilter = vf
}
