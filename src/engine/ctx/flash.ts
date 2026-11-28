import * as THREE from 'three'
import { X } from './state'

export function flashLight(pos: THREE.Vector3, color: number, intensity: number, life: number) {
  let f = X.fxLights.find((q) => q.t <= 0)
  if (!f) f = X.fxLights.reduce((a, b) => (a.t < b.t ? a : b))
  f.l.position.copy(pos)
  f.l.color.setHex(color)
  f.l.intensity = intensity
  f.t = life
  f.max = life
  f.i = intensity
}
