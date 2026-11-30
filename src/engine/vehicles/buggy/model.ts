import * as THREE from 'three'
import { Parts, batchStaticAssembly, disposeAssembly } from '../../assemblies'
import { geo } from '../../assemblies/resources'
import { BUGGY, BUGGY_LAYOUT as L, WHEELS } from './config'
import { buggySurfaces as m } from './surfaces'
import { buggyWheel } from './wheel'
import { buggyBodywork } from './bodywork'
import { buggyCockpit } from './cockpit'
import { buggyLighting } from './lighting'

export function buggyModel() {
  const p = new Parts()
  p.g.name = BUGGY.id
  const lighting = buggyLighting(p.g)
  p.box('full-length-skid-pan', m.frame, [1.31, 0.07, 3.12], [0, -0.19, 0])
  buggyBodywork(p, lighting)
  for (const side of [-1, 1]) {
    p.beam('main-chassis-rail', m.frame, [side * 0.64, -0.12, -1.52], [side * 0.64, -0.12, 1.47], 0.045)
    p.beam('roof-longeron', m.frame, [side * 0.6, 1.05, -0.78], [side * 0.6, 1.05, 0.08], 0.035)
    p.beam('rear-hoop-backstay', m.frame, [side * 0.6, 1.05, -0.78], [side * 0.55, -0.08, -1.53], 0.035)
    p.beam('lower-cabin-diagonal', m.frame, [side * 0.67, -0.1, -0.8], [side * 0.67, 0.2, 0.24], 0.029)
    p.box('cage-foot-mount', m.alloy, [0.13, 0.025, 0.17], [side * 0.66, -0.075, -0.82])
    p.box('wing-mirror-housing', m.frame, [0.11, 0.15, 0.065], [side * 0.78, 0.6, 0.32])
    p.box('wing-mirror-insert', m.alloy, [0.085, 0.12, 0.008], [side * 0.78, 0.6, 0.282])
    p.beam('mirror-stalk', m.frame, [side * 0.65, 0.64, 0.35], [side * 0.78, 0.6, 0.32], 0.012)
  }
  for (const { a, b, r } of L.pillars) p.beam('cage-pillar', m.frame, [...a], [...b], r)
  for (const z of [-0.78, 0.08]) p.beam('roll-hoop-crossbar', m.frame, [-0.6, 1.05, z], [0.6, 1.05, z], 0.035)
  p.beam('rear-hoop-diagonal', m.frame, [-0.6, 1.0, -0.78], [0.6, 0.08, -0.85], 0.028)
  p.box('aluminium-sun-roof', m.paint, [1.28, 0.025, 0.95], [0, 1.085, -0.35])
  for (const z of [-0.5, 0.2, 1.16]) p.beam('chassis-crossmember', m.frame, [-0.64, -0.14, z], [0.64, -0.14, z], 0.035)
  for (const [x, , z] of WHEELS) {
    const s = Math.sign(x)
    p.beam('shock-tower-upright', m.frame, [s * 0.44, -0.12, z], [s * 0.46, 0.36, z], 0.028)
    p.beam('shock-tower-gusset', m.frame, [s * 0.64, -0.12, z + 0.15], [s * 0.46, 0.36, z], 0.023)
    p.box('shock-top-clevis', m.alloy, [0.12, 0.04, 0.07], [s * 0.46, 0.36, z])
  }
  const cockpit = buggyCockpit(p)
  cockpit.steeringTilt.removeFromParent()
  batchStaticAssembly(p.g)
  p.g.add(cockpit.steeringTilt, cockpit.speedNeedle)
  const wheels = WHEELS.map((pos, i) => {
    const steer = new THREE.Group(),
      spin = new THREE.Group()
    spin.add(buggyWheel(Math.sign(pos[0])))
    steer.add(spin)
    steer.position.set(...pos)
    steer.name = 'wheel:' + i
    p.g.add(steer)
    return { steer, spin }
  })
  const coil = geo('buggy:long-travel-coil:v1', () => {
    class Helix extends THREE.Curve<THREE.Vector3> {
      constructor() {
        super()
      }
      getPoint(t: number, target = new THREE.Vector3()) {
        const a = t * Math.PI * 2 * 7
        return target.set(Math.cos(a) * 0.065, t * 0.68 - 0.34, Math.sin(a) * 0.065)
      }
    }
    return new THREE.TubeGeometry(new Helix(), 70, 0.008, 5, false)
  })
  const wishbone = (radius: number) => {
    const a = new Parts()
    for (const z of [-0.18, 0.18]) a.beam('wishbone-leg', m.frame, [0, -0.5, z], [0, 0.5, 0], radius)
    a.beam('wishbone-inner-pivot', m.frame, [0, -0.5, -0.18], [0, -0.5, 0.18], radius)
    batchStaticAssembly(a.g)
    return a.g.children[0] as THREE.Mesh
  }
  const links = WHEELS.map(() => {
    const q = new Parts()
    const arm = wishbone(0.025)
    arm.name = 'lower-wishbone'
    q.g.add(arm)
    const upper = wishbone(0.021)
    upper.name = 'upper-wishbone'
    q.g.add(upper)
    const shock = new Parts()
    shock.cylinder('damper-shaft', m.alloy, 0.023, 1, [0, 0, 0])
    shock.add('seven-turn-coil-spring', coil, m.restraint, [1, 1, 1], [0, 0, 0])
    batchStaticAssembly(shock.g)
    q.g.add(shock.g)
    p.g.add(q.g)
    return { arm, upper, shock: shock.g }
  })
  return {
    group: p.g,
    wheels,
    links,
    lighting,
    ...cockpit,
    dispose: () => {
      disposeAssembly(p.g)
      lighting.dispose()
    },
  }
}
export type BuggyModel = ReturnType<typeof buggyModel>
