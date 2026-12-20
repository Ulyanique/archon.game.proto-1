// Центральная площадка: отдельный namespace не перенумеровывает legacy/detail ID.
import type { Spec } from './sites'
import { kitColliders, type KitKind } from './kit-contract'
import { rotateXZ } from './hub-layout'
export function hubSquare(): Spec[] {
  const out: Spec[] = []
  const add = (id: string, data: Omit<Spec, 'id'>) => out.push({ id: `hub:square:${id}`, ...data } as Spec)
  const box = (id: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, mat: string) => add(id, { k: 'box', x, y, z, sx, sy, sz, mat, tile: 1, solid: false })
  // Крупные сборные плиты, а не повторение одного узора на 15 метрах.
  // Верх .03: дорожки .057–.063 остаются выше, без копланарных поверхностей.
  for (let row = 0; row < 6; row++) for (let col = 0; col < 5; col++) {
    add(`slab:${row}:${col}`, { k: 'paving', x: -5.88 + col * 2.94, y: -.025, z: -6.5 + row * 2.6,
      sx: 2.915, sy: .055, sz: 2.575, edgeWear: .4, mat: 'castConcrete', seed: 9103 + row * 71 + col * 239, solid: true })
  }
  for (const side of [-1, 1]) {
    box(`edge-x:${side}`, side * 7.43, .0175, 0, .14, .035, 16, 'castConcrete')
    box(`edge-z:${side}`, 0, .0175, side * 7.88, 14.72, .035, .24, 'castConcrete')
  }
  const kit = (id: string, kind: KitKind, x: number, z: number, ry = 0) => {
    add(id, { k: 'kit', kind, x, y: 0, z, ry })
    for (const [i, c] of kitColliders(kind).entries()) {
      const [cx, cz] = rotateXZ(x + c.x, z + c.z, x, z, ry)
      add(`${id}:collision:${i}`, { k: 'box', x: cx, y: c.y, z: cz, sx: c.sx, sy: c.sy, sz: c.sz, mat: c.material, ry, hidden: true, solid: true })
    }
  }
  // Карман у Киры вне диагональной дорожки, второй — вдоль клинического двора.
  kit('seat-kira', 'civicBench', 6.6, 9.6, Math.PI + .1)
  kit('seat-clinic', 'civicBench', 14, 4, -.14)
  kit('bin', 'bin', 8.45, 10.05)
  kit('drain', 'drainChannel', 3.3, 7.72)
  kit('litter', 'litter', 7.5, 10.1)
  return out
}
