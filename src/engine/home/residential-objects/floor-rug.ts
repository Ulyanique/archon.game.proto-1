import * as THREE from 'three'
import { Parts, batchStaticAssembly } from '../../assemblies'
import { geo } from '../../assemblies/resources'
import { mat } from '../../materials'
import { fabric } from '../../models/finish'

/** Ковёр лежит, а не стоит доской: край сходит к полу, поле чуть волнится, узор тянется на всё полотно. */
function clothSheet(w: number, d: number) {
  return geo(`rug:${w}:${d}`, () => {
    const g = new THREE.PlaneGeometry(w, d, 16, 20).rotateX(-Math.PI / 2), at = g.getAttribute('position'), uv = g.getAttribute('uv')
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i), z = at.getZ(i), edge = Math.min(w / 2 - Math.abs(x), d / 2 - Math.abs(z)), thick = Math.min(0.012, 0.001 + edge * 0.5)
      at.setY(i, thick + Math.max(0, Math.sin(x * 3.1 + z * 1.7) * Math.sin(z * 2.3 - x)) * 0.007 * Math.min(1, edge * 5))
      // Рисунок вытянут вдоль длинной стороны.
      if (w > d) uv.setXY(i, z / d + 0.5, x / w + 0.5)
    }
    g.computeVertexNormals()
    return g
  })
}
function fringe(w: number, d: number) {
  return geo(`rug-fringe:${w}:${d}`, () => {
    const long = w > d, span = long ? d : w, reach = (long ? w : d) / 2, position: number[] = [], uv: number[] = [], strands = Math.floor(span / 0.017)
    for (const end of [-1, 1]) for (let i = 0; i < strands; i++) {
      const a = (i + 0.5) / strands * span - span / 2, tilt = Math.sin(i * 12.9898 + end) * 0.012, size = 0.045 + Math.abs(Math.sin(i * 4.1)) * 0.018, half = 0.0042
      const near = [[a - half, reach], [a + half, reach]], far = [[a + tilt + half * 0.7, reach + size], [a + tilt - half * 0.7, reach + size]], quad = [near[0]!, near[1]!, far[0]!, near[0]!, far[0]!, far[1]!]
      const order = (end > 0) !== long ? [0, 2, 1, 3, 5, 4] : [0, 1, 2, 3, 4, 5]
      for (const k of order) { const [s, r] = quad[k]!; position.push(long ? end * r! : s!, 0.003, long ? s! : end * r!); uv.push(0, 0) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    return g
  })
}

const PATTERN = { orange: 'carpetRed', rust: 'carpetGreen', dark: 'carpetGrey' } as const
export function buildFloorRug(w: number, d: number, tone: keyof typeof PATTERN) {
  const p = new Parts()
  p.add('rug-base', clothSheet(w, d), mat(PATTERN[tone]), [1, 1, 1], [0, 0, 0])
  if (tone !== 'dark') p.add('rug-fringe', fringe(w, d), fabric('#b8a987'), [1, 1, 1], [0, 0, 0])
  batchStaticAssembly(p.g)
  return p.g
}
