import * as THREE from 'three'
import { Parts, batchStaticAssembly } from '../../assemblies'
import { geo } from '../../assemblies/resources'
import { buggySurfaces as m } from './surfaces'
import { BUGGY } from './config'

/** Tyre dimensions come from configuration; tread corners fit INSIDE the contact envelope. */
export function buggyWheel(side: number) {
  const p = new Parts(),
    rubber = m.rubber,
    rim = m.alloy,
    steel = m.frame,
    metal = m.alloy
  const tyre = geo(
    'buggy:25in-tyre:v2',
    () =>
      new THREE.LatheGeometry(
        [
          [0.166, -0.104],
          [0.232, -0.105],
          [0.282, -0.092],
          [0.304, -0.064],
          [0.309, -0.038],
          [0.309, 0.038],
          [0.304, 0.064],
          [0.282, 0.092],
          [0.232, 0.105],
          [0.166, 0.104],
        ].map(([r, x]) => new THREE.Vector2(r, x)),
        64,
      ),
  )
  p.add('rounded-tyre-carcass', tyre, rubber, [1, 1, 1], [0, 0, 0], [0, 0, Math.PI / 2])
  for (let row = 0; row < 2; row++)
    for (let j = 0; j < 32; j++) {
      const a = ((j + row * 0.5) / 32) * Math.PI * 2
      p.box(
        'staggered-low-profile-lug',
        rubber,
        [0.088, 0.018, 0.044],
        [(row ? 1 : -1) * 0.052, Math.cos(a) * 0.3075, Math.sin(a) * 0.3075],
        [a, 0, 0],
      )
    }
  const dish = geo(
    'buggy:rim-dish:v2',
    () =>
      new THREE.LatheGeometry(
        [
          [0.1, -0.082],
          [0.142, -0.091],
          [0.166, -0.108],
          [0.178, -0.108],
          [0.178, -0.099],
          [0.17, -0.096],
          [0.17, 0.096],
          [0.178, 0.099],
          [0.178, 0.108],
          [0.166, 0.108],
          [0.142, 0.091],
          [0.1, 0.082],
        ].map(([r, x]) => new THREE.Vector2(r, x)),
        48,
      ),
  )
  p.add('pressed-rim-dish-and-bead', dish, rim, [1, 1, 1], [0, 0, 0], [0, 0, Math.PI / 2])
  const ring = geo('buggy:sidewall-bead', () => new THREE.TorusGeometry(0.251, 0.0025, 4, 64))
  for (const face of [-1, 1]) p.add('sidewall-moulding', ring, rubber, [1, 1, 1], [face * 0.104, 0, 0], [0, Math.PI / 2, 0])
  p.cylinder('brake-disc', steel, 0.126, 0.009, [-side * 0.075, 0, 0], [0, 0, Math.PI / 2])
  for (let j = 0; j < 5; j++) {
    const a = (j / 5) * Math.PI * 2
    p.beam(
      'rim-spoke',
      rim,
      [side * 0.098, Math.cos(a) * 0.042, Math.sin(a) * 0.042],
      [side * 0.09, Math.cos(a) * 0.145, Math.sin(a) * 0.145],
      0.012,
    )
  }
  p.cylinder('hub', steel, 0.049, 0.235, [0, 0, 0], [0, 0, Math.PI / 2])
  for (let j = 0; j < 4; j++) {
    const a = ((j + 0.5) / 4) * Math.PI * 2
    p.cylinder('lug-fastener', metal, 0.008, 0.01, [side * 0.112, Math.cos(a) * 0.036, Math.sin(a) * 0.036], [0, 0, Math.PI / 2])
  }
  batchStaticAssembly(p.g)
  // Profile is authored in a 25-inch / 210 mm normalisation frame.
  // Bake physical dimensions into owned merged buffers, never mutate cached sources.
  const scale = new THREE.Matrix4().makeScale(BUGGY.wheelWidth / 0.21, BUGGY.wheelRadius / 0.3175, BUGGY.wheelRadius / 0.3175)
  p.g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.geometry.applyMatrix4(scale)
  })
  return p.g
}
