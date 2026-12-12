import { Parts, batchStaticAssembly } from '../../assemblies'
import { mat } from '../../materials'

export function buildWindowPlant() {
  const p = new Parts()
  const wood = mat('wood')
  const foliage = mat('green')
  p.box('stool-top', wood, [0.34, 0.035, 0.34], [0, 0.34, 0])
  for (const sx of [-0.12, 0.12]) {
    for (const sz of [-0.12, 0.12]) p.box('stool-leg', wood, [0.035, 0.33, 0.035], [sx, 0.165, sz])
  }
  p.cylinder('tin-pot', mat('rust'), 0.11, 0.18, [0, 0.44, 0])
  p.box('leaf-cluster-a', foliage, [0.22, 0.16, 0.08], [0, 0.58, 0], [0.15, 0.4, 0])
  p.box('leaf-cluster-b', foliage, [0.08, 0.18, 0.22], [0, 0.6, 0], [-0.1, 0.3, 0.12])
  batchStaticAssembly(p.g)
  return p.g
}
