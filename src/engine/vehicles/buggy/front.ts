import * as THREE from 'three'
import { geo } from '../../assemblies/resources'
import { Parts } from '../../assemblies'
import { formedLoft, sweptTube, type Point } from './formed'
import { buggySurfaces as m } from './surfaces'
import { BUGGY_LAYOUT as L } from './config'
import type { buggyLighting } from './lighting'

// Same nose/tyre envelope. The ridge stiffens the access panel; folded shoulders
// blend into the wheel brows while leaving the suspension service bays accessible.
export function buggyFront(p: Parts, lighting: ReturnType<typeof buggyLighting>) {
  const rows = [
    [0.62, 0.63, 0.298],
    [0.75, 0.625, 0.284],
    [1.12, 0.38, 0.196],
    [1.45, 0.33, 0.1],
    [1.57, 0.3, 0.065],
  ]
  const hood = formedLoft(
    'pressed-bonnet:v1',
    rows.map(([z, w, h]) => [
      [-w, h - 0.14, z],
      [-w, h - 0.045, z],
      [-w + 0.025, h - 0.005, z],
      [-w * 0.68, h + 0.005, z],
      [-w * 0.37, h + 0.035, z],
      [-w * 0.3, h + 0.048, z],
      [w * 0.3, h + 0.048, z],
      [w * 0.37, h + 0.035, z],
      [w * 0.68, h + 0.005, z],
      [w - 0.025, h - 0.005, z],
      [w, h - 0.045, z],
      [w, h - 0.14, z],
    ]),
  )
  p.add('pressed-bonnet-with-folded-edges', hood, m.paint, [1, 1, 1], [0, 0, 0])
  const bumper = sweptTube(
    'continuous-front-bumper:v1',
    [
      [-0.6, -0.07, 1.7],
      [-0.48, -0.1, 1.71],
      [-0.24, -0.13, 1.705],
      [0, -0.13, 1.717],
      [0.24, -0.13, 1.705],
      [0.48, -0.1, 1.71],
      [0.6, -0.07, 1.7],
    ],
    0.043,
  )
  p.add('mandrel-bent-front-bumper', bumper, m.frame, [1, 1, 1], [0, 0, 0])
  p.round('radiused-intake-surround', m.frame, [0.81, 0.135, 0.07], [0, -0.045, 1.59], 0.018)
  for (let i = -6; i <= 6; i++) p.box('fine-intake-grille', m.alloy, [0.009, 0.086, 0.012], [i * 0.052, -0.04, 1.628])
  const lampFairing = geo('buggy:recessed-headlamp-fairing:v1', () => {
    const outer = new THREE.Shape()
    outer.moveTo(-0.15, -0.065)
    outer.lineTo(0.15, -0.065)
    outer.lineTo(0.16, 0.058)
    outer.lineTo(0.135, 0.08)
    outer.lineTo(-0.135, 0.08)
    outer.lineTo(-0.16, 0.058)
    outer.closePath()
    const aperture = new THREE.Path()
    aperture.moveTo(-0.114, -0.041)
    aperture.lineTo(-0.114, 0.041)
    aperture.lineTo(0.114, 0.041)
    aperture.lineTo(0.114, -0.041)
    aperture.closePath()
    outer.holes.push(aperture)
    return new THREE.ExtrudeGeometry(outer, { depth: 0.065, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 })
  })
  for (const side of [-1, 1]) {
    const wing = formedLoft(
      `formed-front-wing:${side}:v1`,
      [
        [0.66, 0.54, 0.72, 0.34, 0.29],
        [0.9, 0.49, 0.8, 0.42, 0.25],
        [1.3, 0.33, 0.82, 0.42, 0.14],
        [1.5, 0.29, 0.79, 0.42, 0.09],
        [1.59, 0.27, 0.69, 0.38, 0.06],
      ].map(
        ([z, inner, outer, y, h]) =>
          [
            [side * inner, h - 0.025, z],
            [side * inner, h + 0.004, z],
            [side * (inner + 0.1), y - 0.015, z],
            [side * (outer - 0.065), y + 0.015, z],
            [side * (outer - 0.015), y - 0.005, z],
            [side * outer, y - 0.025, z],
            [side * outer, y - 0.065, z],
            [side * (outer - 0.025), y - 0.065, z],
            [side * (outer - 0.025), y - 0.04, z],
            [side * (inner + 0.1), y - 0.04, z],
          ] as Point[],
      ),
    )
    p.add('folded-front-quarter-and-wheel-brow', wing, m.paint, [1, 1, 1], [0, 0, 0])
    p.beam('wing-inner-support', m.frame, [side * 0.27, -0.05, 1.05], [side * 0.53, 0.39, 1.05], 0.018)
    p.beam('bumper-chassis-bracket', m.frame, [side * 0.28, -0.17, 1.05], [side * 0.29, -0.095, 1.7], 0.03)
    p.round('bumper-bracket-plate', m.frame, [0.12, 0.09, 0.045], [side * 0.28, -0.12, 1.1], 0.01)
    for (const dx of [-0.03, 0.03])
      p.cylinder('bumper-bracket-bolt', m.alloy, 0.011, 0.012, [side * 0.28 + dx, -0.12, 1.128], [Math.PI / 2, 0, 0])
    // Dark sockets share the surrounding wing shoulder, lenses sit behind a rolled lip.
    p.round('headlamp-integrated-pocket', m.frame, [0.266, 0.124, 0.06], [side * L.headlamps[1][0], L.lamp[1], L.lamp[2] - 0.055], 0.021)
    p.add(
      'headlamp-fairing-with-recessed-aperture',
      lampFairing,
      m.paint,
      [1, 1, 1],
      [side * L.headlamps[1][0], L.lamp[1], L.lamp[2] - 0.06],
    )
    p.box('recessed-smoked-lens', lighting.front, [0.215, 0.072, 0.009], [side * L.headlamps[1][0], L.lamp[1], L.lamp[2] - 0.02])
    for (const dx of [-0.052, 0.052])
      p.cylinder(
        'recessed-projector-optic',
        lighting.front,
        0.028,
        0.012,
        [side * L.headlamps[1][0] + dx, L.lamp[1], L.lamp[2] - 0.014],
        [Math.PI / 2, 0, 0],
      )
    // The panel split follows the changing shoulder rather than floating above a flat slab.
    for (let i = 0; i < rows.length - 1; i++) {
      const [z, w, h] = rows[i],
        [nz, nw, nh] = rows[i + 1]
      p.beam('bonnet-service-panel-seam', m.frame, [side * w * 0.68, h + 0.008, z], [side * nw * 0.68, nh + 0.008, nz], 0.002)
    }
    p.round('bonnet-flush-latch', m.frame, [0.032, 0.012, 0.062], [side * 0.45, 0.29, 0.76], 0.004).rotation.x = 0.23
    p.cylinder('bonnet-latch-fastener', m.alloy, 0.007, 0.005, [side * 0.45, 0.3, 0.75])
  }
}
