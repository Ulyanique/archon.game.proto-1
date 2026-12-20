import * as THREE from 'three'
import { X } from '../../ctx'
import type { AudioManager } from '../manager'
import { registerSpatialOutput } from './voice-lifecycle'
export function AudioManagerOut(this: AudioManager, pos?: THREE.Vector3 | null): AudioNode {
  const c = this.ctx
  if (!pos) return this.sfxBus
  const p = c.createPanner()
  p.panningModel = 'HRTF'
  p.distanceModel = 'inverse'
  p.refDistance = 7
  p.rolloffFactor = 1.3
  p.maxDistance = 400
  p.positionX.value = pos.x
  p.positionY.value = pos.y
  p.positionZ.value = pos.z
  let node: AudioNode = p
  const chain: AudioNode[] = [p]
  if (!X.phys.los(X.camera.position, pos)) {
    const lp = c.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 650
    lp.connect(p)
    node = lp
    chain.unshift(lp)
  }
  p.connect(this.sfxBus)
  p.connect(this.revSend)
  registerSpatialOutput(node, chain)
  return node
}
