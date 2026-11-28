import * as THREE from 'three'
import { X } from '../../ctx'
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
  // редкие бытовые звуки: молот, скрип, дальний разговор — «сцена живёт», пока игрок стоит
  if (inSet && !st.combat && !st.indoor) {
    this.villageT -= dt
    if (this.villageT <= 0) {
      this.villageT = 7 + Math.random() * 14
      const r = Math.random()
      if (r < 0.45) {
        this.synthesis.tone(this.amb, 880 + Math.random() * 500, 620, 0.28, 0.055, 'triangle', 0.02)
        this.synthesis.noise(this.amb, 0.05, 2600, 4, 0.05, 'bandpass', 0.02)
      } else if (r < 0.75) {
        this.synthesis.noise(this.amb, 0.16, 900, 1.4, 0.05, 'lowpass', 0.05)
      } else {
        this.synthesis.tone(this.amb, 214, 196, 0.5, 0.03, 'sine', 0.01)
        this.synthesis.tone(this.amb, 320, 300, 0.45, 0.02, 'triangle', 0.12)
      }
    }
  }
  this.windFilter.frequency.setTargetAtTime(380 + Math.sin(T * 0.23) * 160 + Math.sin(T * 0.071) * 100, T, 0.5)
  // счётчик Гейгера
  if (st.rad > 0.08) {
    this.geigerT -= dt
    if (this.geigerT < 0) {
      this.geigerT = (0.5 - st.rad * 0.4) * (0.3 + Math.random() * 1.4)
      this.synthesis.noise(this.sfxBus, 0.015, 3500, 2, 0.35, 'highpass')
    }
  }
  // слушатель
  const L = c.listener
  const p = X.camera.position
  const f = new THREE.Vector3(0, 0, -1).applyQuaternion(X.camera.quaternion)
  if (L.positionX) {
    L.positionX.value = p.x
    L.positionY.value = p.y
    L.positionZ.value = p.z
    L.forwardX.value = f.x
    L.forwardY.value = f.y
    L.forwardZ.value = f.z
    L.upX.value = 0
    L.upY.value = 1
    L.upZ.value = 0
  }
}
