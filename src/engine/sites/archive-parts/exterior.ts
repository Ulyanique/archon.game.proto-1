import type { B } from '../builder'

export function buildArchiveExterior(b: B) {
  // снаружи
  for (const [x, z] of [
    [-9, 15],
    [9, 15],
    [-20, -9],
    [20, 12],
  ])
    b.lamp(x, z, 'amber', 5)
  b.crate(-15.9, -4.0, 0.5)
  b.crate(-17.5, -1.2, 0.5)
  b.crate(-18.6, -6.5, 0.5)
  b.crate(-17.0, -7.2, 0.5)
  b.barrel(-14.2, -10.6)
  b.barrel(14, 14)
  b.pickup('f_noodle', 2, -17.2, -3.8)
  b.add({ k: 'turretpad', x: b.s.x - 7, y: b.s.y0, z: b.s.z + 15 })
  b.add({ k: 'turretpad', x: b.s.x + 7, y: b.s.y0, z: b.s.z + 15 })
}
