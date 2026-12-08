import type { Settings } from '../../../game/store'
import type { AudioManager } from '../manager'
export function AudioManagerSetVolumes(this: AudioManager, s: Settings): void {
  this.vol = { master: s.volMaster, music: s.volMusic, sfx: s.volSfx, amb: s.volAmb, voice: s.volVoice }
  if (!this.ready) return
  this.master.gain.value = s.volMaster
  this.music.gain.value = s.volMusic
  this.sfxBus.gain.value = s.volSfx
  this.amb.gain.value = s.volAmb
  this.voice.gain.value = s.volVoice
}
