import * as THREE from 'three'
import type { AudioManager } from '../manager'
import { discardAudioRandomness } from '../voice-gate'
const SHOTS = new Set(['pistol', 'auto', 'rifle', 'shotgun', 'sniper', 'melee', 'energy', 'drone'])
const LOUDNESS: Record<string, number> = { pistol: 0.8, auto: 0.8, shotgun: 1.15, sniper: 1.25, melee: 0.45, energy: 0.7, drone: 0.6 }

export function AudioManagerShot(this: AudioManager, type: string, pos?: THREE.Vector3 | null): void {
  if (!this.ready) return
  const big = type === 'sniper' ? 1.6 : type === 'shotgun' ? 1.4 : type === 'rifle' ? 1.2 : type === 'pistol' ? 0.8 : 0.9
  const duration = type === 'energy' ? 0.3 : type === 'drone' ? 0.17 : 0.5 * big + 0.06
  if (!this.cueGate.allow(`shot:${type}`, (this.ctx?.currentTime ?? 0) * 1000, duration * 1000, 0, 8)) {
    discardAudioRandomness(type === 'energy' ? 2 : type === 'drone' ? 0 : type === 'melee' ? 6 : 4)
    return
  }
  if (this.play(`shot:${SHOTS.has(type) ? type : 'rifle'}`, { pos, gain: (pos ? 1.1 : 0.6) * (LOUDNESS[type] ?? 1), spread: type === 'auto' ? 0.03 : 0.04, reach: type === 'melee' ? 4 : type === 'drone' ? 9 : 15, wet: type === 'melee' ? 0.2 : 1.2 })) return
  const o = this.synthesis.out(pos)
  if (type === 'energy') {
    this.synthesis.tone(o, 900, 120, 0.25, 0.3, 'sawtooth')
    this.synthesis.noise(o, 0.15, 3000, 1, 0.15)
    return
  }
  if (type === 'drone') {
    this.synthesis.tone(o, 1400, 300, 0.12, 0.12, 'square')
    return
  }
  this.synthesis.noise(o, 0.18 * big, 1600, 0.7, 0.55 * big)
  this.synthesis.tone(o, 140, 40, 0.2 * big, 0.5 * big)
  this.synthesis.noise(o, 0.5 * big, 300, 0.5, 0.2 * big, 'lowpass')
  if (type === 'melee') {
    this.synthesis.noise(o, 0.12, 700, 1, 0.25)
  }
}
