import * as THREE from 'three'
import type { AudioManager } from '../manager'
import { discardAudioRandomness } from '../voice-gate'
export function AudioManagerExplosion(this: AudioManager, pos: THREE.Vector3): void {
  if (!this.ready) return
  if (!this.cueGate.allow('explosion', (this.ctx?.currentTime ?? 0) * 1000, 1.5 * 1000, 30, 3, true)) {
    discardAudioRandomness(6)
    return
  }
  if (this.play('explosion', { pos, gain: 1.5, reach: 16, wet: 1.6 })) return
  const o = this.synthesis.out(pos)
  this.synthesis.noise(o, 1.4, 260, 0.4, 1.2, 'lowpass')
  this.synthesis.tone(o, 90, 20, 1.2, 1.0)
  this.synthesis.noise(o, 0.4, 2000, 0.5, 0.6)
}
