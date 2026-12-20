import * as THREE from 'three'
import { mat } from '../../materials'
import { ball, enamel, geo, linen, metal, soil } from '../resources'
import type { KitMeshContext } from './context'
export function buildMarketStall(ctx: KitMeshContext) {
  const { p, wood } = ctx

  for (const x of [-3, 3]) for (const z of [-1.4, 1.4]) p.beam('timber-post', wood, [x, 0, z], [x, 3.25, z], 0.07)

  for (const z of [-1.4, 1.4]) p.beam('cross-beam', wood, [-3.1, 3.1, z], [3.1, 3.1, z], 0.07)

  for (let i = 0; i < 8; i++) {
    const gg = geo(`tarp:${i}`, () => {
      const g = new THREE.PlaneGeometry(0.83, 3.8, 2, 12),
        pos = g.attributes.position
      for (let v = 0; v < pos.count; v++) {
        const z = pos.getY(v)
        pos.setXYZ(v, pos.getX(v), 3.3 - Math.abs(z) * 0.2 - 0.07 * Math.sin(z * 2), z)
      }
      g.computeVertexNormals()
      return g
    })
    p.add('canvas-awning', gg, i % 2 ? mat('cloth') : mat('green'), [1, 1, 1], [-2.9 + i * 0.83, 0, 0])
  }

  p.box('counter-top', wood, [5.8, 0.09, 1], [0, 1.1, 1.25])

  for (let i = 0; i < 15; i++) p.box('counter-board', wood, [0.36, 1, 0.06], [-2.65 + i * 0.38, 0.55, 1.72])

  for (let i = 0; i < 12; i++)
    p.add('stored-produce', ball, i % 3 ? soil : linen, [0.1, 0.07, 0.12], [-1.9 + (i % 4) * 0.17, 1.23 + Math.floor(i / 4) * 0.08, 1.3])

  for (let i = 0; i < 5; i++) {
    p.cylinder('bottle-body', enamel, 0.05, 0.18, [0.7 + i * 0.16, 1.23, 1.35])
    p.cylinder('bottle-neck', metal, 0.022, 0.07, [0.7 + i * 0.16, 1.35, 1.35])
  }
}
