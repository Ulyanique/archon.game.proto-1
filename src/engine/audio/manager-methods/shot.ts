import * as THREE from 'three'
import type { AudioManager } from '../manager'
export function AudioManagerShot(this: AudioManager, type: string, pos?: THREE.Vector3 | null): void {
  if (!this.ready) return
  const o = this.synthesis.out(pos)
  const big = type === 'sniper' ? 1.6 : type === 'shotgun' ? 1.4 : type === 'rifle' ? 1.2 : type === 'pistol' ? 0.8 : 0.9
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
