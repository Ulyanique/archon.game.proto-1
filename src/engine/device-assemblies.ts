import { buildMedstation } from './device-assemblies/medstation'
import { buildVending } from './device-assemblies/vending'
// Обслуживаемые напольные аппараты: фасад +Z, основание Y=0, размеры в метрах.
// Типовые прототипы: автомат баночных напитков и перевязочная станция с отсосом.
import * as THREE from 'three'
import { Parts, batchStaticAssembly } from './assemblies'
import { finishMaterial } from './finishes'

export type DetailedDevice = 'vending' | 'medstation'
export function detailedDevice(dev: DetailedDevice) {
  const p = new Parts()
  const paint = finishMaterial('paintedSteel', '#873c32'),
    cream = finishMaterial('paintedSteel', '#c7c8b2'),
    green = finishMaterial('paintedSteel', '#456e61')
  let lamp: THREE.Mesh
  lamp = dev === 'vending' ? buildVending(p, paint, cream, green) : buildMedstation(p, paint, cream, green)
  p.g.name = `device:${dev}`
  batchStaticAssembly(p.g, new Set([lamp]))
  // Габариты охватывают выдачу/полку и рукоятку; центр коллайдера остаётся у основания.
  return { g: p.g, size: (dev === 'vending' ? [0.96, 1.88, 1] : [1, 1.62, 0.76]) as [number, number, number], light: lamp }
}
