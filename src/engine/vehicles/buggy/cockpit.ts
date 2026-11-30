import * as THREE from 'three'
import { Parts, batchStaticAssembly } from '../../assemblies'
import { label } from '../../assemblies/label'
import { buggySurfaces as m } from './surfaces'
import { BUGGY_LAYOUT as L } from './config'

export function buggyCockpit(p: Parts) {
  for (const side of [-1, 1]) {
    const x = side * L.driverX
    p.round('bucket-seat-base', m.rubber, [0.52, 0.15, 0.6], [x, 0.02, -0.32], 0.065)
    p.round('reclined-bucket-back', m.rubber, [0.48, 0.69, 0.16], [x, 0.36, -0.63], 0.055).rotation.x = -0.16
    p.round('integrated-head-rest', m.rubber, [0.29, 0.2, 0.13], [x, 0.78, -0.7], 0.045)
    for (const dx of [-0.21, 0.21]) {
      p.beam('seat-bolster', m.rubber, [x + dx, 0.12, -0.12], [x + dx, 0.61, -0.66], 0.06)
      p.beam('seat-slider', m.alloy, [x + dx, -0.1, -0.63], [x + dx, -0.1, -0.04], 0.017)
    }
    for (const dx of [-0.105, 0.105])
      p.beam('four-point-shoulder-harness', m.restraint, [x + dx, 0.68, -0.555], [x + dx * 0.4, 0.13, -0.22], 0.022)
    p.beam('lap-restraint', m.restraint, [x - 0.22, 0.15, -0.3], [x + 0.22, 0.15, -0.3], 0.024)
    p.box('harness-cam-buckle', m.alloy, [0.065, 0.055, 0.025], [x, 0.15, -0.265])
  }
  p.box('dashboard-shell', m.frame, [1.23, 0.21, 0.25], [0, 0.46, 0.59], [0.13, 0, 0])
  p.box('passenger-grab-bar-base', m.frame, [0.39, 0.1, 0.12], [-0.39, 0.43, 0.42])
  p.beam('passenger-grab-handle', m.alloy, [-0.6, 0.42, 0.36], [-0.21, 0.42, 0.36], 0.019)
  p.beam('left-steering-column', m.frame, [L.driverX, 0.32, 0.57], [L.driverX, 0.48, 0.23], 0.025)
  p.box('centre-tunnel', m.frame, [0.17, 0.19, 0.78], [0, 0.02, -0.04])
  p.beam('range-selector', m.alloy, [0, 0.11, 0.14], [0, 0.25, 0.08], 0.014)
  p.round('selector-knob', m.rubber, [0.06, 0.05, 0.07], [0, 0.26, 0.08], 0.016)
  for (const dx of [-0.09, 0.09]) p.box('driver-pedal', m.alloy, [0.075, 0.015, 0.13], [L.driverX + dx, -0.08, 0.61], [0.3, 0, 0])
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
  p.box('dash-manufacturer-plate', label('ARCHON / 09'), [0.25, 0.045, 0.006], [-0.17, 0.49, 0.448])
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
