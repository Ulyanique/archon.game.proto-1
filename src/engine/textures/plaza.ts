import type * as THREE from 'three'
export function createPlazaTexture(concrete: THREE.CanvasTexture) {
  const plazaTex = concrete.clone()
  plazaTex.needsUpdate = true
  plazaTex.repeat.set(7, 7)
  return plazaTex
}
