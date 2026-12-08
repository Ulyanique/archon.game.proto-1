import * as THREE from 'three'
import { bus } from '../../game/logic'
import { terminals } from './registry'

export function updateTerminalsGlow(t: number) {
  for (const q of terminals) {
    const m = q.screen.material as THREE.MeshStandardMaterial
    m.emissiveIntensity = 1 + Math.sin(t * 9 + q.key.length) * 0.08 + (Math.random() < 0.02 ? -0.4 : 0)
  }
}

bus.on('flushChunkObjs', () => {
  /* зарезервировано */
})
