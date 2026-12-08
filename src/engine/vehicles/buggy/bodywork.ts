import * as THREE from 'three'
import { buggyFront } from './front'
import { Parts } from '../../assemblies'
import { geo } from '../../assemblies/resources'
import { buggySurfaces as m } from './surfaces'
import type { buggyLighting } from './lighting'

/** Tapered bonnet, side intrusion panels and exposed rear powertrain: NOT a scaled cart. */
export function buggyBodywork(p: Parts, lighting: ReturnType<typeof buggyLighting>) {
  buggyFront(p, lighting)
  for (const side of [-1, 1]) {
    const panel = geo('buggy:side-intrusion-panel:v1', () => {
      const shape = new THREE.Shape()
      shape.moveTo(-0.87, -0.17)
      shape.lineTo(0.66, -0.17)
      shape.lineTo(0.62, 0.05)
      shape.lineTo(0.15, 0.24)
      shape.lineTo(-0.65, 0.29)
      shape.lineTo(-0.87, 0.17)
      shape.closePath()
      return new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: false }).rotateY(-Math.PI / 2)
    })
    p.add('formed-side-intrusion-panel', panel, m.paint, [1, 1, 1], [side * 0.69, 0, 0])
    p.beam('side-sill-slider', m.frame, [side * 0.74, -0.13, -0.84], [side * 0.74, -0.13, 0.65], 0.044)
    p.beam('door-top-rail', m.frame, [side * 0.7, 0.28, -0.62], [side * 0.7, 0.22, 0.18], 0.028)
    for (const z of [-0.64, 0.05, 0.5])
      p.cylinder('body-panel-fastener', m.alloy, 0.013, 0.01, [side * 0.725, 0.02, z], [0, 0, Math.PI / 2])
    p.box('rear-quarter-cover', m.paint, [0.2, 0.12, 0.9], [side * 0.46, 0.24, -1.09], [0, 0, side * 0.12])
    p.cylinder('rear-stop-lamp', lighting.rear, 0.055, 0.035, [side * 0.59, 0.24, -1.57], [Math.PI / 2, 0, 0])
    p.box('rear-reverse-lamp', lighting.reverse, [0.085, 0.045, 0.025], [side * 0.42, 0.22, -1.58])
    p.beam('rear-bumper', m.frame, [0, -0.08, -1.67], [side * 0.53, -0.08, -1.65], 0.04)
  }
  // Engine behind the seat bulkhead, radiator in its own rear cooling frame.
  p.box('rear-seat-firewall', m.frame, [1.3, 0.65, 0.045], [0, 0.2, -0.88])
  p.round('engine-crankcase', m.alloy, [0.55, 0.4, 0.48], [0, -0.01, -1.15], 0.05)
  p.box('cylinder-head', m.frame, [0.62, 0.14, 0.37], [0, 0.23, -1.15])
  for (let i = -3; i <= 3; i++) p.box('head-cooling-rib', m.alloy, [0.018, 0.05, 0.35], [i * 0.075, 0.31, -1.15])
  p.cylinder('intake-plenum', m.frame, 0.085, 0.45, [0.24, 0.31, -1.13], [Math.PI / 2, 0, 0])
  p.beam('high-air-intake', m.frame, [0.24, 0.31, -1.05], [0.37, 0.7, -0.83], 0.05)
  p.cylinder('air-cleaner', m.frame, 0.095, 0.17, [0.37, 0.72, -0.83])
  p.box('radiator-frame', m.frame, [0.79, 0.36, 0.085], [0, 0.15, -1.54])
  for (let i = -6; i <= 6; i++) p.box('radiator-core-fin', m.alloy, [0.018, 0.29, 0.015], [i * 0.05, 0.15, -1.59])
  p.cylinder('exhaust-can', m.alloy, 0.085, 0.49, [-0.4, 0.02, -1.22], [Math.PI / 2, 0, 0])
  p.beam('exhaust-header', m.alloy, [-0.2, 0.07, -1.1], [-0.4, 0.02, -1.42], 0.025)
  p.cylinder('tailpipe-dark-outlet', m.frame, 0.045, 0.035, [-0.4, 0.02, -1.48], [Math.PI / 2, 0, 0])
  for (const side of [-1, 1]) p.beam('rear-engine-bay-brace', m.frame, [side * 0.66, 0.58, -0.84], [side * 0.55, -0.1, -1.57], 0.029)
}
