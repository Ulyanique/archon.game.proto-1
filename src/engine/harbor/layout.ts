import { coastX, SEA_LEVEL } from '../geography/region'
import { naturalHeightAt } from '../terrain/natural'
import type { Spec } from '../sites/types'
/** Two low-water work landings, not a fabricated coastal city. Coordinates in metres.
 * 2.4 m walking deck / 180 mm piles / 0.65 m freeboard are authored small-pier assumptions. */
export const HARBORS = [0, 240].map((z, i) => ({
  id: `coast:${i}`,
  name: i ? 'Южный промерный пост' : 'Береговая стоянка',
  x: coastX(z),
  z,
  y: SEA_LEVEL + 0.65,
}))
export function berth(h = HARBORS[0]) {
  return { x: h.x + 14, y: SEA_LEVEL + 0.3, z: h.z + 2.25, yaw: Math.PI / 2 }
}
export function harborSpecs(cx: number, cz: number): Spec[] {
  const out: Spec[] = []
  const box = (
    h: (typeof HARBORS)[number],
    id: string,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    mat = 'wood',
    extra = {},
  ) => out.push({ id: `${h.id}:${id}`, k: 'box', x, y, z, sx, sy, sz, mat, solid: true, ...extra })
  for (const h of HARBORS) {
    const start = naturalHeightAt(h.x - 8, h.z) + 0.1,
      dy = h.y - start,
      len = Math.hypot(10, dy)
    box(h, 'gangway', h.x - 3, (start + h.y) / 2 - 0.07, h.z, len, 0.14, 2.4, 'wood', { rz: Math.atan2(dy, 10) })
    for (let i = 0; i < 3; i++) box(h, `deck${i}`, h.x + 5 + i * 6, h.y - 0.09, h.z, 6, 0.18, 2.4)
    for (const x of [3, 9, 15, 21])
      for (const side of [-1, 1]) {
        const wx = h.x + x,
          z = h.z + side * 1.05,
          bed = naturalHeightAt(wx, z),
          top = h.y + 0.85
        box(h, `pile:${x}:${side}`, wx, (bed - 0.8 + top) / 2, z, 0.18, top - bed + 0.8, 0.18, 'metal')
      }
    box(h, 'handrail', h.x + 9, h.y + 0.85, h.z - 1.05, 18, 0.08, 0.08, 'metal')
    box(h, 'shore-rail', h.x + 5, h.y + 0.85, h.z + 1.05, 6, 0.08, 0.08, 'metal')
    for (const x of [12.4, 15.6]) box(h, `cleat:${x}`, h.x + x, h.y + 0.07, h.z + 0.92, 0.28, 0.14, 0.12, 'metal')
  }
  return out.filter((s) => Math.floor(s.x / 64) === cx && Math.floor(s.z / 64) === cz)
}
