import { buggyLighting } from './lighting'
import * as THREE from 'three'
import { Parts, batchStaticAssembly, disposeAssembly } from '../../assemblies'
import { mat } from '../../materials'
import { geo } from '../../assemblies/resources'
import { BUGGY, WHEELS } from './config'

export function buggyModel() {
  const p = new Parts(),
    steel = mat('dark'),
    paint = mat('green'),
    rubber = mat('rubber'),
    aluminium = mat('metal')
  p.g.name = BUGGY.id
  const lighting = buggyLighting(p.g)
  p.box('skid-plate', steel, [0.96, 0.08, 2.36], [0, -0.18, 0])
  p.box('front-hood', paint, [1, 0.2, 0.65], [0, 0.13, 0.83])
  p.box('rear-engine-cover', paint, [1.05, 0.24, 0.55], [0, 0.12, -0.99])
  for (const side of [-1, 1]) {
    p.beam('chassis-rail', steel, [side * 0.46, -0.1, -1.2], [side * 0.46, -0.1, 1.2], 0.045)
    p.beam('roll-cage-front', steel, [side * 0.48, 0, 0.67], [side * 0.45, 1.22, 0.36], 0.035)
    p.beam('roll-cage-rear', steel, [side * 0.48, 0, -0.76], [side * 0.45, 1.22, -0.56], 0.035)
    p.beam('roof-rail', steel, [side * 0.45, 1.22, -0.56], [side * 0.45, 1.22, 0.36], 0.035)
    p.beam('door-intrusion-bar', steel, [side * 0.5, 0.08, -0.62], [side * 0.5, 0.4, 0.64], 0.03)
    p.round('bucket-seat', rubber, [0.4, 0.13, 0.48], [side * 0.25, 0.06, -0.1], 0.04)
    p.round('seat-back', rubber, [0.4, 0.61, 0.12], [side * 0.25, 0.38, -0.34], 0.04)
    p.box('harness', steel, [0.045, 0.55, 0.025], [side * 0.25, 0.41, -0.265])
    p.cylinder('rear-brake-lamp', lighting.rear, 0.055, 0.035, [side * 0.38, 0.22, -1.29], [Math.PI / 2, 0, 0])
    p.cylinder('reverse-lamp', lighting.reverse, 0.035, 0.035, [side * 0.23, 0.22, -1.29], [Math.PI / 2, 0, 0])
  }
  for (const z of [-1.24, 1.24]) p.beam('bumper', steel, [-0.58, -0.04, z], [0.58, -0.04, z], 0.04)
  p.beam('roof-crossbar', steel, [-0.45, 1.22, 0.36], [0.45, 1.22, 0.36], 0.035)
  p.beam('cage-diagonal', steel, [-0.46, 1.2, -0.56], [0.46, 0.04, -0.76], 0.025)
  p.box('dashboard', steel, [0.92, 0.2, 0.18], [0, 0.4, 0.48])
  p.beam('steering-column', steel, [-0.25, 0.31, 0.47], [-0.25, 0.48, 0.25], 0.018)
  p.ring('steering-wheel', rubber, 0.15, [-0.25, 0.5, 0.24], [0.35, 0, 0])
  p.cylinder('instrument', aluminium, 0.055, 0.02, [-0.25, 0.46, 0.37], [Math.PI / 2, 0, 0])
  p.box('radiator', steel, [0.76, 0.3, 0.1], [0, 0.05, -1.27])
  for (let i = 0; i < 10; i++) p.box('cooling-fin', aluminium, [0.025, 0.26, 0.015], [-0.32 + i * 0.07, 0.05, -1.33])
  p.cylinder('muffler', aluminium, 0.09, 0.45, [0.35, 0.02, -0.96], [Math.PI / 2, 0, 0])
  for (const x of [-0.38, 0.38]) p.cylinder('headlamp-lens', lighting.front, 0.095, 0.055, [x, 0.24, 1.17], [Math.PI / 2, 0, 0])
  batchStaticAssembly(p.g)
  const wheels = WHEELS.map((pos, i) => {
    const wp = new Parts()
    const tyre = geo(
      'buggy:25in-tyre',
      () =>
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(0.18, -0.105),
            new THREE.Vector2(0.27, -0.105),
            new THREE.Vector2(0.31, -0.08),
            new THREE.Vector2(BUGGY.wheelRadius, -0.04),
            new THREE.Vector2(BUGGY.wheelRadius, 0.04),
            new THREE.Vector2(0.31, 0.08),
            new THREE.Vector2(0.27, 0.105),
            new THREE.Vector2(0.18, 0.105),
          ],
          32,
        ),
    )
    wp.add('all-terrain-tyre', tyre, rubber, [1, 1, 1], [0, 0, 0], [0, 0, Math.PI / 2])
    wp.cylinder('wheel-rim', aluminium, 0.18, BUGGY.wheelWidth + 0.012, [0, 0, 0], [0, 0, Math.PI / 2])
    wp.cylinder('hub', steel, 0.055, BUGGY.wheelWidth + 0.025, [0, 0, 0], [0, 0, Math.PI / 2])
    for (let j = 0; j < 20; j++) {
      const a = (j / 20) * Math.PI * 2
      wp.box('tread-block', rubber, [0.19, 0.045, 0.1], [0, Math.cos(a) * BUGGY.wheelRadius, Math.sin(a) * BUGGY.wheelRadius], [a, 0, 0])
    }
    batchStaticAssembly(wp.g)
    const steer = new THREE.Group(),
      spin = new THREE.Group()
    spin.add(wp.g)
    steer.add(spin)
    steer.position.set(...pos)
    steer.name = 'wheel:' + i
    p.g.add(steer)
    return { steer, spin }
  })
  const links = WHEELS.map(() => {
    const q = new Parts()
    const arm = q.beam('suspension-arm', steel, [0, 0, 0], [0, 1, 0], 0.025)
    const shock = q.beam('damper', aluminium, [0, 0, 0], [0, 1, 0], 0.035)
    p.g.add(q.g)
    return { arm, shock }
  })
  return {
    group: p.g,
    wheels,
    links,
    lighting,
    dispose: () => {
      disposeAssembly(p.g)
      lighting.dispose()
    },
  }
}
export type BuggyModel = ReturnType<typeof buggyModel>
