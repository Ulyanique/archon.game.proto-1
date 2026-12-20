import { buildBreakerMain } from './devices-parts/breaker_main'
import { buildDefault } from './devices-parts/default'
import { buildIntercom } from './devices-parts/intercom'
import { buildRouter } from './devices-parts/router'
import * as THREE from 'three'
import { detailedDevice } from '../device-assemblies'
import { generatorAssembly } from '../generator-assembly'
import { noticeboardAssembly } from '../noticeboard'

export function deviceMesh(dev: string): { g: THREE.Group; size: [number, number, number]; light?: THREE.Mesh } {
  if (dev === 'jobs') return noticeboardAssembly()
  if (dev === 'generator') return generatorAssembly()
  if (dev === 'vending' || dev === 'medstation') return detailedDevice(dev)
  const g = new THREE.Group()
  let size: [number, number, number] = [1, 1.4, 1]
  let light: THREE.Mesh | undefined
  switch (dev) {
    case 'intercom':
      ;({ size, light } = buildIntercom(g))
      break
    case 'breaker_ext':
    case 'breaker_main':
      ;({ size, light } = buildBreakerMain(g))
      break
    case 'router':
      ;({ size, light } = buildRouter(g))
      break
    default:
      ;({ size, light } = buildDefault(g))
      break
  }
  g.traverse((o) => {
    ;(o as THREE.Mesh).castShadow = true
  })
  return { g, size, light }
}
