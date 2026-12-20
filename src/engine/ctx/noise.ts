import * as THREE from 'three'
import { X } from './state'

export function makeNoise(pos: THREE.Vector3, radius: number) {
  X.noises.push({ pos: pos.clone(), radius, t: X.now })
}
