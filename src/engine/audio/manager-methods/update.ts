import { updateBeds } from '../ambience/beds'
import { updateCalls } from '../ambience/calls'
import { updateGeiger } from '../ambience/geiger'
import { updateListener } from '../ambience/listener'
import { updateSpace } from '../ambience/space'
import { updateVillage } from '../ambience/village'
import { updateStorm } from '../ambience/storm'
import { ambienceLevels, type AudioState } from '../levels'
import type { AudioManager } from '../manager'
export function AudioManagerUpdate(this: AudioManager, dt: number, st: AudioState): void {
  if (!this.ready) return
  this.state = st
  const c = this.ctx
  const T = c.currentTime
  const set = (n: string, v: number, tc = 1.5) => this.g[n].gain.setTargetAtTime(v, T, tc)
  const inSet = st.zone === 'settlement'
  const LV = ambienceLevels(st)
  const musicMix = st.musicEnabled === false ? 0 : Math.max(0, Math.min(1, st.musicVolume ?? 1))
  const ambienceMix = Math.max(0, Math.min(1, st.ambienceVolume ?? 1))
  this.music.gain.setTargetAtTime(this.vol.music * musicMix, T, 1.2)
  this.amb.gain.setTargetAtTime(this.vol.amb * ambienceMix, T, 1.5)
  set('drone', LV.drone, 1.2)
  set('pad', LV.pad, 2.5)
  set('arch', LV.arch, 2)
  set('sub', LV.sub, 1)
  set('wind', LV.wind, 1.5)
  set('hum', LV.hum, 2)
  // поселение «дышит»: говор слышен днём, ночью стихает; кузня звенит только у поселения и не в бою
  set('voices', LV.voices, 2.5)
  set('metal', LV.metal, 3)
  if (this.voicesFilter) this.voicesFilter.frequency.setTargetAtTime(560 + Math.sin(T * 0.17) * 90 + Math.sin(T * 0.43) * 45, T, 0.8)
  updateVillage.call(this, dt, st, inSet)
  updateStorm.call(this, dt, st)
  updateSpace.call(this, st)
  updateBeds.call(this, st)
  updateCalls.call(this, dt, st)
  // Короткие, редкие комнатные звуки: мягкое оседание дерева в спальне и капля/труба в санузле.
  if (st.indoor && st.homeRoom && !st.combat) {
    if (this.homeSoundRoom !== st.homeRoom) {
      this.homeSoundRoom = st.homeRoom
      this.homeSoundT = 4 + Math.random() * 3
    }
    this.homeSoundT -= dt
    if (this.homeSoundT <= 0) {
      this.homeSoundT = 11 + Math.random() * 17
      const quiet = st.moving ? 0.65 : 1
      if (st.homeRoom === 'bathroom') {
        this.synthesis.tone(this.amb, 1380 + Math.random() * 220, 720, 0.16, 0.026 * quiet, 'sine')
        this.synthesis.tone(this.amb, 520, 390, 0.24, 0.012 * quiet, 'sine', 0.11)
      } else {
        this.synthesis.tone(this.amb, 188 + Math.random() * 34, 142, 0.42, 0.018 * quiet, 'triangle')
        this.synthesis.noise(this.amb, 0.12, 1100, 1.2, 0.009 * quiet, 'lowpass', 0.08)
      }
    }
  } else {
    this.homeSoundRoom = undefined
    this.homeSoundT = 5
  }
  // Continuous shower texture is synthesized as softly overlapping filtered-noise droplets.
  if (st.indoor && st.homeRoom === 'bathroom' && st.homeShower && !st.combat) {
    this.showerSoundT -= dt
    if (this.showerSoundT <= 0) {
      this.showerSoundT = 0.34 + Math.random() * 0.06
      const gain = st.moving ? 0.012 : 0.018
      this.synthesis.noise(this.amb, 0.48, 1450, 0.7, gain, 'lowpass')
      this.synthesis.noise(this.amb, 0.14, 2500, 1.4, gain * 0.38, 'bandpass', 0.12)
    }
  } else {
    this.showerSoundT = 0
  }
  this.windFilter.frequency.setTargetAtTime(380 + Math.sin(T * 0.23) * 160 + Math.sin(T * 0.071) * 100, T, 0.5)
  updateGeiger.call(this, dt, st)
  updateListener.call(this)
}
