import * as THREE from 'three'
import { Parts } from '../../assemblies'
import { geo } from '../../assemblies/resources'
import { formedLoft, harnessWebbing, type Point } from './formed'
import { buggySurfaces as m } from './surfaces'
import { BUGGY_LAYOUT as L } from './config'

function beltSlot(x: number) {
  const h = new THREE.Path()
  h.moveTo(x - 0.026, 0.622)
  h.lineTo(x + 0.026, 0.622)
  h.quadraticCurveTo(x + 0.035, 0.622, x + 0.035, 0.631)
  h.lineTo(x + 0.035, 0.657)
  h.quadraticCurveTo(x + 0.035, 0.666, x + 0.026, 0.666)
  h.lineTo(x - 0.026, 0.666)
  h.quadraticCurveTo(x - 0.035, 0.666, x - 0.035, 0.657)
  h.lineTo(x - 0.035, 0.631)
  h.quadraticCurveTo(x - 0.035, 0.622, x - 0.026, 0.622)
  return h
}
export function buggySeats(p: Parts) {
  const shell = geo('buggy:bucket-shell-with-harness-slots:v1', () => {
    const s = new THREE.Shape()
    s.moveTo(-0.18, 0.03)
    s.lineTo(-0.21, 0.3)
    s.lineTo(-0.255, 0.56)
    s.quadraticCurveTo(-0.29, 0.69, -0.23, 0.72)
    s.lineTo(-0.15, 0.76)
    s.lineTo(-0.145, 0.85)
    s.quadraticCurveTo(-0.14, 0.915, -0.07, 0.915)
    s.lineTo(0.07, 0.915)
    s.quadraticCurveTo(0.14, 0.915, 0.145, 0.85)
    s.lineTo(0.15, 0.76)
    s.lineTo(0.23, 0.72)
    s.quadraticCurveTo(0.29, 0.69, 0.255, 0.56)
    s.lineTo(0.21, 0.3)
    s.lineTo(0.18, 0.03)
    s.closePath()
    s.holes.push(beltSlot(-0.105), beltSlot(0.105))
    return new THREE.ExtrudeGeometry(s, {
      depth: 0.032,
      bevelEnabled: true,
      bevelSize: 0.008,
      bevelThickness: 0.006,
      bevelSegments: 2,
      curveSegments: 6,
    })
  })
  const pan = formedLoft(
    'bucket-pan:v1',
    [
      [0.02, 0.22, 0.04],
      [-0.08, 0.25, 0.01],
      [-0.32, 0.25, -0.04],
      [-0.61, 0.2, -0.02],
    ].map(([z, w, y]) => [
      [-w, y + 0.08, z],
      [-w + 0.025, y + 0.11, z],
      [-w + 0.065, y + 0.025, z],
      [w - 0.065, y + 0.025, z],
      [w - 0.025, y + 0.11, z],
      [w, y + 0.08, z],
      [w - 0.02, y - 0.055, z],
      [-w + 0.02, y - 0.055, z],
    ]),
  )
  const basePad = formedLoft(
    'seat-cushion:v1',
    [
      [-0.015, 0.15, 0.078],
      [-0.065, 0.192, 0.11],
      [-0.3, 0.185, 0.075],
      [-0.51, 0.16, 0.092],
    ].map(([z, w, y]) => [
      [-w, y - 0.045, z],
      [-w, y - 0.008, z],
      [-w + 0.018, y + 0.008, z],
      [w - 0.018, y + 0.008, z],
      [w, y - 0.008, z],
      [w, y - 0.045, z],
      [w - 0.015, y - 0.055, z],
      [-w + 0.015, y - 0.055, z],
    ]),
  )
  const backPad = formedLoft(
    'lumbar-and-back-cushion:v1',
    [
      [0.13, 0.13, -0.6],
      [0.21, 0.17, -0.577],
      [0.37, 0.17, -0.615],
      [0.55, 0.19, -0.675],
      [0.585, 0.17, -0.688],
    ].map(([y, w, z]) => [
      [-w, y, z - 0.04],
      [-w, y, z - 0.01],
      [-w + 0.016, y, z + 0.006],
      [w - 0.016, y, z + 0.006],
      [w, y, z - 0.01],
      [w, y, z - 0.04],
      [w - 0.014, y, z - 0.05],
      [-w + 0.014, y, z - 0.05],
    ]),
  )
  p.beam('harness-anchor-crossmember', m.frame, [-0.62, 0.42, -0.82], [0.62, 0.42, -0.82], 0.024)
  for (const side of [-1, 1]) {
    const x = side * L.driverX
    p.add('continuous-bucket-back-shell-with-slots', shell, m.frame, [1, 1, 1], [x, -0.02, -0.67], [-0.13, 0, 0])
    p.add('moulded-seat-pan', pan, m.frame, [1, 1, 1], [x, 0, 0])
    p.add('shaped-seat-base-cushion', basePad, m.upholstery, [1, 1, 1], [x, 0, 0])
    p.add('shaped-lumbar-cushion', backPad, m.upholstery, [1, 1, 1], [x, 0, 0])
    p.round('headrest-pad', m.upholstery, [0.23, 0.15, 0.065], [x, 0.795, -0.716], 0.025).rotation.x = -0.13
    for (const dx of [-0.2, 0.2]) p.beam('seat-slider', m.alloy, [x + dx, -0.1, -0.6], [x + dx, -0.1, -0.04], 0.014)
    for (const sign of [-1, 1]) {
      const dx = sign * 0.105
      const route: Point[] = [
        [dx, 0.41, -0.83],
        [dx, 0.6, -0.78],
        [dx, 0.627, -0.725],
        [dx, 0.585, -0.675],
        [dx * 0.87, 0.38, -0.6],
        [dx * 0.74, 0.19, -0.557],
        [dx * 0.5, 0.123, -0.46],
        [dx * 0.25, 0.125, -0.28],
      ]
      p.add('flat-45mm-shoulder-webbing', harnessWebbing(route), m.restraint, [1, 1, 1], [x, 0, 0])
      const lap: Point[] = [
        [sign * 0.23, 0.075, -0.38],
        [sign * 0.16, 0.135, -0.34],
        [sign * 0.055, 0.137, -0.28],
        [0, 0.131, -0.26],
      ]
      p.add('flat-lap-webbing', harnessWebbing(lap, 0.045, [0, 0, 1]), m.restraint, [1, 1, 1], [x, 0, 0])
      p.box('harness-adjuster-frame', m.alloy, [0.052, 0.014, 0.037], [x + dx * 0.6, 0.13, -0.415])
      p.box('harness-adjuster-slot', m.frame, [0.033, 0.003, 0.02], [x + dx * 0.6, 0.139, -0.415])
      p.cylinder('harness-anchor-bolt', m.alloy, 0.012, 0.014, [x + dx, 0.425, -0.82])
      // Subtle sewn seams at the cushion boundary, not noisy wear on every surface.
      p.beam('seat-cushion-piping', m.rubber, [x + sign * 0.16, 0.091, -0.09], [x + sign * 0.153, 0.065, -0.43], 0.002)
      p.beam('lumbar-cushion-seam', m.rubber, [x + sign * 0.14, 0.24, -0.576], [x + sign * 0.15, 0.53, -0.66], 0.002)
    }
    p.cylinder('four-point-cam-lock', m.alloy, 0.028, 0.017, [x, 0.139, -0.26])
    p.box('cam-lock-release-tab', m.frame, [0.035, 0.009, 0.013], [x, 0.152, -0.26])
  }
}
