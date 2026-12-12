import { Parts, batchStaticAssembly } from '../assemblies'

/** Finalize and position a complete static home prop before it is added to a scene. */
export function finishHomeObject(p: Parts, name: string, x: number, y: number, z: number, ry = 0) {
  batchStaticAssembly(p.g)
  p.g.position.set(x, y, z)
  p.g.rotation.y = ry
  p.g.name = name
  return p.g
}
