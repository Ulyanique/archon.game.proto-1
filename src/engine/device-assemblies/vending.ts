import * as THREE from 'three'
import { Parts, label } from '../assemblies'
import { mat } from '../materials'
import { wearPatch } from '../weathering'
import { feet, indicator, screws, stainless } from './resources'
export function buildVending(p: Parts, paint: THREE.Material, cream: THREE.Material, green: THREE.Material) {
  let lamp: THREE.Mesh

  feet(p, 0.36, 0.3)
  p.round('insulated-cabinet', paint, [0.94, 1.77, 0.8], [0, 0.985, -0.025], 0.035)
  p.round('front-door', cream, [0.89, 1.66, 0.045], [0, 1, 0.39])
  for (const x of [-0.445, 0.445]) p.box('door-gasket', mat('rubber'), [0.012, 1.62, 0.018], [x, 1, 0.416])
  p.box('brand-panel', label('ВОЛЬТ / VOLT'), [0.76, 0.19, 0.008], [0, 1.69, 0.418])
  p.round('display-recess', mat('dark'), [0.55, 0.83, 0.02], [-0.105, 1.12, 0.424])
  for (let row = 0; row < 3; row++) {
    p.box('display-shelf', stainless, [0.5, 0.018, 0.15], [-0.105, 0.78 + row * 0.25, 0.43])
    for (let col = 0; col < 3; col++) {
      const x = -0.27 + col * 0.16,
        y = 0.87 + row * 0.25
      p.cylinder('drink-can', row % 2 ? green : paint, 0.046, 0.16, [x, y, 0.425])
      p.cylinder('can-lid', stainless, 0.047, 0.008, [x, y + 0.081, 0.425])
      p.box('can-label', cream, [0.055, 0.045, 0.004], [x, y, 0.47])
    }
  }
  p.box('display-glass', mat('glass'), [0.52, 0.8, 0.009], [-0.105, 1.12, 0.487])
  for (let i = 0; i < 3; i++) {
    p.round('selection-button', green, [0.12, 0.11, 0.024], [0.285, 1.4 - i * 0.21, 0.43], 0.012)
    p.box('selection-label', cream, [0.07, 0.016, 0.004], [0.285, 1.4 - i * 0.21, 0.445])
  }
  p.box('coin-slot-surround', stainless, [0.14, 0.12, 0.013], [0.285, 0.78, 0.431])
  p.box('coin-slot', mat('dark'), [0.055, 0.006, 0.008], [0.285, 0.8, 0.442])
  p.cylinder('coin-return', stainless, 0.025, 0.02, [0.285, 0.75, 0.45], [Math.PI / 2, 0, 0])
  p.round('delivery-surround', stainless, [0.69, 0.2, 0.035], [0, 0.52, 0.433], 0.015)
  p.box('delivery-opening', mat('dark'), [0.61, 0.13, 0.012], [0, 0.53, 0.454])
  p.box('delivery-flap', green, [0.59, 0.085, 0.012], [0, 0.55, 0.468], [0.18, 0, 0])
  for (let i = 0; i < 7; i++) p.box('compressor-louvre', mat('dark'), [0.64, 0.009, 0.01], [0, 0.19 + i * 0.023, 0.422])
  for (const y of [0.4, 1.5]) p.cylinder('service-hinge', stainless, 0.015, 0.09, [-0.45, y, 0.42])
  p.cylinder('service-lock', stainless, 0.018, 0.012, [0.4, 0.62, 0.43], [Math.PI / 2, 0, 0])
  lamp = p.box('ready-indicator', indicator, [0.05, 0.018, 0.008], [0.285, 1.52, 0.444])
  screws(p, 0.4, [0.13, 1.8], 0.421)
  // Контактный износ: низ сервисной дверцы и кромки, не случайная ржавчина на витрине.
  for (const x of [-0.43, 0.43]) p.g.add(wearPatch('paintChip', 0.025, 1.25, [x, 0.9, 0.419], [], 0))
  p.g.add(wearPatch('shoe', 0.48, 0.11, [0, 0.4, 0.421]))
  p.g.add(wearPatch('rust', 0.065, 0.2, [-0.443, 0.34, 0.43], [], 2))

  return lamp
}
