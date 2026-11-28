import * as THREE from 'three'
import type { AudioManager } from '../manager'
export function AudioManagerExplosion(this: AudioManager, pos: THREE.Vector3): void {
  if (!this.ready) return
  const o = this.synthesis.out(pos)
  this.synthesis.noise(o, 1.4, 260, 0.4, 1.2, 'lowpass')
  this.synthesis.tone(o, 90, 20, 1.2, 1.0)
  this.synthesis.noise(o, 0.4, 2000, 0.5, 0.6)
}
