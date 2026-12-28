import type * as THREE from 'three'
import type { AudioManager } from '../manager'

/** Свист пули у головы: он говорит, откуда стреляют, раньше, чем приходит звук выстрела. */
export function AudioManagerFlyby(this: AudioManager, pos: THREE.Vector3): void {
  if (!this.ready || !this.bank) return
  if (!this.cueGate.allow('flyby', this.ctx.currentTime * 1000, 340, 45, 3)) return
  this.play('gun:flyby', { pos, gain: 0.8, spread: 0.12, wet: 0.3, reach: 2.5 })
}
