import { Parts, batchStaticAssembly } from '../../assemblies'
import { metal } from '../../assemblies/resources'
import { mat } from '../../materials'

export function buildHearthFuelSet() {
  const p = new Parts()
  const wood = mat('wood')
  const dark = mat('dark')

  // Сколоченный короб с заготовленными дровами
  p.box('woodbox-bottom', wood, [0.76, 0.03, 0.44], [0, 0.02, 0])
  p.box('woodbox-back', wood, [0.76, 0.38, 0.028], [0, 0.21, -0.21])
  p.box('woodbox-front', wood, [0.76, 0.24, 0.028], [0, 0.14, 0.21])
  for (const sx of [-0.37, 0.37]) {
    p.box('woodbox-side', wood, [0.03, 0.38, 0.44], [sx, 0.21, 0])
  }
  for (const [lx, ly, lz] of [
    [-0.2, 0.1, 0],
    [0, 0.1, 0.02],
    [0.2, 0.1, -0.01],
    [-0.1, 0.22, -0.02],
    [0.12, 0.22, 0.01],
    [0.02, 0.31, -0.01],
  ]) {
    p.cylinder('firewood-log', wood, 0.058, 0.38, [lx, ly, lz], [Math.PI / 2, 0.06, 0])
  }

  // Зольное ведро, совок и прислонённая к стене кочерга
  p.beam('ash-bucket', metal, [0.56, 0.01, 0.02], [0.56, 0.28, 0.02], 0.12, 1.16)
  p.ring('ash-bail', dark, 0.12, [0.56, 0.28, 0.02], [0.4, 0, 0])
  p.beam('fire-poker', dark, [0.76, 0.01, 0.04], [0.72, 0.86, -0.18], 0.009)
  p.box('poker-hook', dark, [0.06, 0.014, 0.014], [0.79, 0.03, 0.04])

  batchStaticAssembly(p.g)
  return p.g
}
