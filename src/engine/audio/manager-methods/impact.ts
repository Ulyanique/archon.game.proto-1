import * as THREE from 'three'
import type { AudioManager } from '../manager'
import type { ImpactKind } from '../synth/contact'
import { discardAudioRandomness } from '../voice-gate'
export function AudioManagerImpact(this: AudioManager, pos: THREE.Vector3, kind: ImpactKind): void {
  if (!this.ready) return
  if (!this.cueGate.allow(`impact:${kind}`, (this.ctx?.currentTime ?? 0) * 1000, 0.16 * 1000, 0, 6)) {
    discardAudioRandomness(kind === 'flesh' || kind === 'wood' ? 2 : 3)
    return
  }
  if (this.play(`impact:${kind}`, { pos, gain: kind === 'flesh' ? 0.6 : 0.5, spread: 0.1, reach: 5 })) return
  const o = this.synthesis.out(pos)
  if (kind === 'flesh') {
    this.synthesis.noise(o, 0.1, 500, 1, 0.3)
    this.synthesis.tone(o, 110, 60, 0.1, 0.2)
  } else if (kind === 'wood') {
    this.synthesis.noise(o, 0.1, 900, 2, 0.25)
    this.synthesis.tone(o, 200, 90, 0.08, 0.15, 'triangle')
  } else {
    this.synthesis.noise(o, 0.08, 2500, 3, 0.2)
    this.synthesis.tone(o, 1800 + Math.random() * 800, 900, 0.06, 0.08, 'triangle')
  }
}
