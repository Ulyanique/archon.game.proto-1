import * as THREE from 'three'
import { Parts, batchStaticAssembly, disposeAssembly } from '../../assemblies'
import { geo } from '../../assemblies/resources'
import { BUGGY, BUGGY_LAYOUT as L, WHEELS } from './config'
import { buggySurfaces as m } from './surfaces'
import { buggyWheel } from './wheel'
import { buggyBodywork } from './bodywork'
import { buggyCockpit } from './cockpit'
import { buggyLighting } from './lighting'
import { suspensionPoints, setWishbone, setRods, wishboneGeometry } from './suspension'

export function buggyModel() {
  const p = new Parts()
  p.g.name = BUGGY.id
  const lighting = buggyLighting(p.g)
  p.box('cabin-skid-pan', m.frame, [1.28, 0.07, 1.46], [0, -0.19, -0.12])
  p.box('nose-skid-pan', m.frame, [0.54, 0.07, 0.96], [0, -0.16, 1.09])
  p.box('engine-skid-pan', m.frame, [0.68, 0.07, 0.72], [0, -0.19, -1.2])
  buggyBodywork(p, lighting)
  for (const side of [-1, 1]) {
    p.beam('main-cabin-rail', m.frame, [side * 0.6, -0.12, -0.82], [side * 0.6, -0.12, 0.6], 0.035)
    p.beam('front-rail-inboard-return', m.frame, [side * 0.6, -0.12, 0.6], [side * 0.25, -0.12, 0.84], 0.03)
    p.beam('front-inboard-rail', m.frame, [side * 0.25, -0.12, 0.84], [side * 0.25, -0.12, 1.57], 0.03)
    p.beam('rear-rail-inboard-return', m.frame, [side * 0.6, -0.12, -0.82], [side * 0.3, -0.12, -1.0], 0.03)
    p.beam('rear-inboard-rail', m.frame, [side * 0.3, -0.12, -1.0], [side * 0.3, -0.12, -1.55], 0.03)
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
  for (const z of [-0.5, 0.2, 1.16]) {
    const w = z > 1 ? 0.25 : 0.6
    p.beam('chassis-crossmember', m.frame, [-w, -0.14, z], [w, -0.14, z], 0.03)
  }
  for (let i = 0; i < 4; i++) {
    const { shockTop } = suspensionPoints(i, BUGGY.restLength, 0),
      s = Math.sign(WHEELS[i][0]),
      z = WHEELS[i][2]
    for (const offset of [-0.14, 0.14]) {
      p.beam('shock-tower-fork-leg', m.frame, [s * 0.25, -0.12, z + offset], [shockTop.x, shockTop.y, z + offset], 0.021)
    }
    p.box('shock-top-clevis', m.alloy, [0.08, 0.028, 0.32], shockTop.toArray())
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
  const coil = geo('buggy:inboard-coil:v2', () => {
    class Helix extends THREE.Curve<THREE.Vector3> {
      constructor() {
        super()
      }
      getPoint(t: number, target = new THREE.Vector3()) {
        const a = t * Math.PI * 2 * 7
        return target.set(Math.cos(a) * 0.043, t - 0.5, Math.sin(a) * 0.043)
      }
    }
    return new THREE.TubeGeometry(new Helix(), 70, 0.008, 5, false)
  })
  const links = WHEELS.map((_, i) => {
    const arm = new THREE.Mesh(wishboneGeometry(), m.frame),
      upper = new THREE.Mesh(wishboneGeometry(), m.frame)
    for (const mesh of [arm, upper]) {
      mesh.userData.ownedAssemblyGeometry = true
      mesh.castShadow = true
      mesh.receiveShadow = true
      p.g.add(mesh)
    }
    const shock = new THREE.Group(),
      damper = new THREE.Mesh(wishboneGeometry(), m.alloy)
    damper.userData.ownedAssemblyGeometry = true
    damper.castShadow = true
    const spring = new THREE.Mesh(coil, m.restraint)
    spring.castShadow = true
    shock.add(damper, spring)
    p.g.add(shock)
    let lastLength = NaN,
      lastAngle = NaN
    const update = (length: number, angle: number) => {
      if (length === lastLength && angle === lastAngle) return
      lastLength = length
      lastAngle = angle
      const points = suspensionPoints(i, length, angle)
      setWishbone(arm, points.lowerRoot, points.lower, 0.19, 0.019)
      setWishbone(upper, points.upperRoot, points.upper, 0.17, 0.016)
      const d = points.shockTop.clone().sub(points.shockBottom),
        l = d.length()
      shock.position.copy(points.shockBottom)
      shock.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
      setRods(damper, [
        [new THREE.Vector3(0, l - 0.28, 0), new THREE.Vector3(0, l, 0), 0.025],
        [new THREE.Vector3(), new THREE.Vector3(0, l - 0.28, 0), 0.013],
        [new THREE.Vector3(0, l - 0.29, 0), new THREE.Vector3(0, l - 0.265, 0), 0.031],
      ])
      spring.position.y = l / 2
      spring.scale.y = l - 0.09
    }
    update(BUGGY.restLength, 0)
    return { arm, upper, shock, update }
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
