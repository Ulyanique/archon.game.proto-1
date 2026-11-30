import type { AudioManager } from '../manager'
import { engineVoice, type EngineSound } from '../vehicle-engine'

export function AudioManagerVehicleEngine(this: AudioManager, sound: EngineSound | null, immediate = false) {
  if (!this.ready) return
  const valid =
    sound &&
    Number.isFinite(sound.frequency) &&
    Number.isFinite(sound.gain) &&
    [sound.position.x, sound.position.y, sound.position.z].every(Number.isFinite)
  if (immediate || this.ctx.state !== 'running' || this.vol.master <= 0 || this.vol.sfx <= 0) {
    this.engineVoice?.dispose()
    this.engineVoice = undefined
    return
  }
  if (!valid) {
    if (this.engineVoice?.release()) {
      this.engineVoice.dispose()
      this.engineVoice = undefined
    }
    return
  }
  const profile = sound.profile ?? 'buggy'
  if (this.engineVoice && this.engineVoice.profile !== profile) {
    this.engineVoice.dispose()
    this.engineVoice = undefined
  }
  this.engineVoice ??= engineVoice(this.ctx, this.sfxBus, profile)
  this.engineVoice.update({
    ...sound,
    frequency: Math.max(25, Math.min(140, sound.frequency)),
    gain: Math.max(0, Math.min(0.08, sound.gain)),
  })
}
