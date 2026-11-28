import { updateGeiger } from '../ambience/geiger'
import { updateListener } from '../ambience/listener'
import { updateVillage } from '../ambience/village'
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
  updateVillage.call(this, dt, st, inSet)
  this.windFilter.frequency.setTargetAtTime(380 + Math.sin(T * 0.23) * 160 + Math.sin(T * 0.071) * 100, T, 0.5)
  updateGeiger.call(this, dt, st)
  updateListener.call(this)
}
