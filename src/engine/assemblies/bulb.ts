import * as THREE from 'three'
import { mat } from '../materials'
import { Parts } from './parts'
import { ball, enamel, geo, light, metal, templates } from './resources'

/** Подвес: розетка, кабель, керамика, резьба E27, колба, отражатель, клетка. */
export function bulbFixture(): THREE.Group {
  if (templates.has('bulb')) return templates.get('bulb')!.clone(true)
  const p = new Parts()
  p.cylinder('ceiling-rose', metal, 0.11, 0.035, [0, 0.21, 0])
  p.cylinder('flex-cable', mat('rubber'), 0.008, 0.2, [0, 0.1, 0])
  p.cylinder('ceramic-holder', enamel, 0.036, 0.07, [0, -0.03, 0])
  p.cylinder('E27-base', metal, 0.014, 0.025, [0, -0.075, 0])
  for (let i = 0; i < 4; i++) p.ring('screw-thread', metal, 0.0145, [0, -0.065 - i * 0.006, 0], [Math.PI / 2, 0, 0])
  p.add('frosted-bulb', ball, light, [0.045, 0.062, 0.045], [0, -0.13, 0])
  const shade = geo('shade', () => new THREE.CylinderGeometry(0.075, 0.2, 0.1, 24, 1, true))
  p.add('spun-reflector', shade, enamel, [1, 1, 1], [0, -0.075, 0])
  for (const y of [-0.105, -0.24]) p.ring('guard-ring', metal, 0.11, [0, y, 0], [Math.PI / 2, 0, 0])
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3,
      x = Math.cos(a) * 0.11,
      z = Math.sin(a) * 0.11
    p.beam('guard-wire', metal, [x, -0.1, z], [x * 0.7, -0.24, z * 0.7], 0.004)
  }
  p.g.name = 'E27-caged-pendant'
  templates.set('bulb', p.g)
  return p.g.clone(true)
}
