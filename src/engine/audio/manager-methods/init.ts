import { initHum } from '../initialization/hum'
import { initMetal } from '../initialization/metal'
import { initMusicLayers } from '../initialization/music-layers'
import { initNoiseBuffer } from '../initialization/noise-buffer'
import { initReverb } from '../initialization/reverb'
import { initRouting } from '../initialization/routing'
import { initVoices } from '../initialization/voices'
import { initWind } from '../initialization/wind'
import { SoundBank, workerSource } from '../bank/bank'
import type { AudioManager } from '../manager'
export function AudioManagerInit(this: AudioManager): void {
  if (this.ready) {
    if (this.ctx.state === 'suspended') this.ctx.resume()
    return
  }
  try {
    const AC = window.AudioContext || (window as any).webkitAudioContext
    this.ctx = new AC()
  } catch {
    return
  }
  const c = this.ctx
  const mk = (v = 1) => {
    const g = c.createGain()
    g.gain.value = v
    return g
  }
  initRouting.call(this, mk)
  initNoiseBuffer.call(this)
  initReverb.call(this, mk)
  initMusicLayers.call(this, mk)
  initWind.call(this, mk)
  initHum.call(this, mk)
  initVoices.call(this, mk)
  initMetal.call(this, mk)
  const source = workerSource()
  if (source) this.bank = new SoundBank(c, source)
  this.ready = true
  this.timer = setInterval(() => this.synthesis.schedule(), 100)
  this.nextT = c.currentTime + 0.2
}
