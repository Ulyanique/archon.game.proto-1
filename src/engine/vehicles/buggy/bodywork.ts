import * as THREE from 'three'
import { Parts } from '../../assemblies'
import { geo } from '../../assemblies/resources'
import { mat } from '../../materials'
import { WHEELS } from './config'
import type { buggyLighting } from './lighting'

/** Cosmetic panels inside the existing chassis envelope; no extra colliders. */
export function buggyBodywork(p: Parts, lighting: ReturnType<typeof buggyLighting>) {
  const paint = mat('green'),
    steel = mat('dark'),
    metal = mat('metal')
  const hood = geo('buggy:sloped-bonnet', () => {
    const g = new THREE.BoxGeometry(1, 0.2, 0.65),
      pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0) pos.setY(i, pos.getY(i) - (pos.getZ(i) > 0 ? 0.085 : 0))
    g.computeVertexNormals()
    return g
  })
  p.add('sloped-bonnet', hood, paint, [1, 1, 1], [0, 0.13, 0.83])
  p.box('front-intake-backing', steel, [0.56, 0.14, 0.035], [0, 0.025, 1.17])
  for (let j = -4; j <= 4; j++) p.box('intake-louvre', metal, [0.018, 0.105, 0.02], [j * 0.052, 0.025, 1.194])
  for (const side of [-1, 1]) {
    p.beam('bumper-mount', steel, [side * 0.44, -0.12, 0.91], [side * 0.55, -0.04, 1.24], 0.025)
    p.cylinder('headlamp-housing', steel, 0.115, 0.11, [side * 0.38, 0.24, 1.15], [Math.PI / 2, 0, 0])
    const bezel = geo('buggy:lamp-bezel', () => new THREE.TorusGeometry(0.098, 0.009, 6, 48))
    p.add('headlamp-bezel', bezel, metal, [1, 1, 1], [side * 0.38, 0.24, 1.207])
    const lens = geo('buggy:lamp-lens', () => new THREE.CylinderGeometry(0.09, 0.09, 0.015, 48))
    p.add('smoked-headlamp-lens', lens, lighting.front, [1, 1, 1], [side * 0.38, 0.24, 1.206], [Math.PI / 2, 0, 0])
    const optic = geo('buggy:optical-rings', () => new THREE.TorusGeometry(0.065, 0.002, 4, 48))
    p.add('lens-optical-ridge', optic, lighting.front, [1, 1, 1], [side * 0.38, 0.24, 1.215])
    p.beam('bonnet-seam', steel, [side * 0.45, 0.231, 0.51], [side * 0.45, 0.152, 1.115], 0.003)
    p.cylinder('bonnet-latch', metal, 0.015, 0.012, [side * 0.4, 0.223, 0.58])
  }
  const arch = geo('buggy:formed-wheel-arch', () => {
    const shape = new THREE.Shape(),
      count = 24
    for (let i = 0; i <= count; i++) {
      const a = ((-60 + (i * 120) / count) * Math.PI) / 180
      const x = Math.sin(a) * 0.4,
        y = Math.cos(a) * 0.4
      if (i === 0) shape.moveTo(x, y)
      else shape.lineTo(x, y)
    }
    for (let i = count; i >= 0; i--) {
      const a = ((-60 + (i * 120) / count) * Math.PI) / 180
      shape.lineTo(Math.sin(a) * 0.38, Math.cos(a) * 0.38)
    }
    shape.closePath()
    return new THREE.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: false, steps: 1 }).rotateY(Math.PI / 2).translate(-0.09, 0, 0)
  })
  for (const [x, , z] of WHEELS) {
    p.add('formed-wheel-arch', arch, paint, [1, 1, 1], [x, -0.1, z])
    p.beam('fender-stay', steel, [Math.sign(x) * 0.46, 0.02, z], [x, 0.28, z], 0.012)
  }
}
