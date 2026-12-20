import * as THREE from 'three'
import { Parts, batchStaticAssembly } from '../../assemblies'
import { label } from '../../assemblies/label'
import { buggySurfaces as m } from './surfaces'
import { BUGGY_LAYOUT as L } from './config'
import { buggySeats } from './seats'
import { formedLoft } from './formed'

export function buggyCockpit(p: Parts) {
  buggySeats(p)
  // Thin folded fascia leaves the knee/foot space open below. Instrument pod
  // grows out of the fascia, rather than mounting a dial on a solid cross-cabin bar.
  const fascia = formedLoft(
    'folded-dashboard:v1',
    [-0.63, -0.56, 0, 0.56, 0.63].map((x) => [
      [x, 0.37, 0.51],
      [x, 0.385, 0.455],
      [x, 0.52, 0.455],
      [x, 0.56, 0.51],
      [x, 0.55, 0.67],
      [x, 0.532, 0.67],
      [x, 0.54, 0.515],
      [x, 0.506, 0.476],
      [x, 0.39, 0.476],
      [x, 0.39, 0.51],
    ]),
  )
  p.add('folded-dashboard-fascia', fascia, m.frame, [1, 1, 1], [0, 0, 0])
  const pod = formedLoft(
    'instrument-binnacle:v1',
    [
      [0.475, 0.125],
      [0.54, 0.13],
      [0.64, 0.1],
    ].map(([z, w]) => [
      [-w, 0.51, z],
      [-w, 0.62, z],
      [-w * 0.8, 0.68, z],
      [w * 0.8, 0.68, z],
      [w, 0.62, z],
      [w, 0.51, z],
    ]),
  )
  p.add('instrument-binnacle', pod, m.frame, [1, 1, 1], [L.driverX, 0, 0])
  p.round('instrument-sun-visor', m.rubber, [0.29, 0.018, 0.19], [L.driverX, 0.682, 0.498], 0.008)
  for (const x of [-0.57, 0.57]) p.beam('dashboard-frame-mount', m.frame, [x, 0.385, 0.53], [x, 0.23, 0.68], 0.016)
  for (const x of [-0.57, -0.24]) p.beam('passenger-grab-handle-standoff', m.frame, [x, 0.44, 0.49], [x, 0.42, 0.345], 0.016)
  p.beam('passenger-grab-handle', m.rubber, [-0.57, 0.42, 0.345], [-0.24, 0.42, 0.345], 0.023)
  p.beam('left-steering-column', m.frame, [L.driverX, 0.32, 0.57], [L.driverX, 0.48, 0.23], 0.025)
  p.box('centre-tunnel', m.frame, [0.17, 0.19, 0.78], [0, 0.02, -0.04])
  p.beam('range-selector', m.alloy, [0, 0.11, 0.14], [0, 0.25, 0.08], 0.014)
  p.round('selector-knob', m.rubber, [0.06, 0.05, 0.07], [0, 0.26, 0.08], 0.016)
  for (const dx of [-0.09, 0.09]) {
    const x = L.driverX + dx
    p.box('driver-pedal', m.alloy, [0.075, 0.015, 0.13], [x, -0.08, 0.61], [0.3, 0, 0])
    p.beam('pedal-pivot-arm', m.frame, [x, -0.08, 0.64], [x, 0.025, 0.72], 0.012)
    for (let i = -1; i <= 1; i++)
      p.box('pedal-grip-rib', m.rubber, [0.06, 0.008, 0.009], [x, -0.069 + i * 0.009, 0.61 + i * 0.029], [0.3, 0, 0])
  }
  p.cylinder('speedometer-bezel', m.alloy, 0.088, 0.025, [L.driverX, 0.59, 0.47], [Math.PI / 2, 0, 0])
  p.cylinder('speedometer-face', m.rubber, 0.078, 0.027, [L.driverX, 0.59, 0.465], [Math.PI / 2, 0, 0])
  for (let i = 0; i <= 10; i++) {
    const a = ((-135 + i * 27) * Math.PI) / 180
    p.box(
      'speedometer-engraved-tick',
      m.alloy,
      [0.004, 0.012, 0.004],
      [L.driverX + Math.sin(a) * 0.067, 0.59 + Math.cos(a) * 0.067, 0.449],
      [0, 0, -a],
    )
  }
  p.box('speedometer-units', label('0   60   120 km/h'), [0.125, 0.018, 0.004], [L.driverX, 0.565, 0.441])
  p.box('dash-manufacturer-plate', label('ARCHON / 09'), [0.21, 0.032, 0.006], [-0.4, 0.502, 0.448])
  for (let i = 0; i < 3; i++) {
    p.box('rocker-switch', m.rubber, [0.028, 0.047, 0.025], [0.12 + i * 0.052, 0.48, 0.445])
    p.box('rocker-mark', m.alloy, [0.012, 0.004, 0.003], [0.12 + i * 0.052, 0.49, 0.43])
  }
  const wheel = new Parts()
  wheel.ring('three-spoke-steering-rim', m.rubber, 0.165, [0, 0, 0])
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2
    wheel.beam('steering-spoke', m.alloy, [0, 0, 0], [Math.sin(a) * 0.15, Math.cos(a) * 0.15, 0], 0.012)
  }
  wheel.cylinder('steering-hub', m.frame, 0.043, 0.045, [0, 0, 0], [Math.PI / 2, 0, 0])
  // One material for this independently rotating assembly, not three draw calls.
  wheel.g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.material = m.frame
  })
  batchStaticAssembly(wheel.g)
  const tilt = new THREE.Group()
  tilt.position.set(L.driverX, 0.48, 0.23)
  tilt.rotation.x = 0.4
  tilt.add(wheel.g)
  p.g.add(tilt)
  const needle = new Parts()
  needle.box('live-speed-needle', m.restraint, [0.004, 0.057, 0.004], [0, 0.025, 0])
  needle.g.position.set(L.driverX, 0.59, 0.443)
  // Added AFTER chassis batching by caller; it is the only live dashboard pointer.
  return { steeringWheel: wheel.g, steeringTilt: tilt, speedNeedle: needle.g }
}
