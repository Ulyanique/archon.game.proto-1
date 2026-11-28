import * as THREE from 'three'
import { batchStaticAssembly, consoleAssembly } from '../../assemblies'

export function terminalMesh() {
  const { g, screen } = consoleAssembly()
  batchStaticAssembly(g, new Set([screen]))
  const light = new THREE.PointLight(0x42ff9a, 0.6, 5)
  light.position.set(0, 1.2, 0.7)
  g.add(light)
  return { g, screen, light }
}
