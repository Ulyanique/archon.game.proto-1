// План поселения: старые точки сюжетных NPC остаются внутри своих помещений.
// Небольшой разворот пристроек и разные силуэты вместо случайного поворота декора.
export const HUB_BUILDINGS = [
  { name: 'admin', x: -18, z: -16, w: 14, d: 10, h: 4.2, angle: 0 },
  { name: 'workshop', x: 22, z: -14, w: 10, d: 8, h: 4.2, angle: 0 },
  { name: 'clinic', x: 18, z: 18, w: 9, d: 8, h: 3.8, angle: -.12 },
  { name: 'barracks', x: -34, z: 6, w: 8, d: 14, h: 3.6, angle: .065 },
  { name: 'chapel', x: -30, z: -32, w: 8, d: 8, h: 4, angle: 0 },
  { name: 'bar', x: 36, z: 4, w: 9, d: 8, h: 3.6, angle: .17 },
] as const
export function rotateXZ(x: number, z: number, cx: number, cz: number, angle: number): [number, number] {
  const c = Math.cos(angle), s = Math.sin(angle)
  return [cx + (x - cx) * c + (z - cz) * s, cz - (x - cx) * s + (z - cz) * c]
}
/** Мягкие грунтовые возвышения, не под домами, порогами и основными маршрутами. */
export function hubRelief(x: number, z: number): number {
  if (Math.abs(x) < 9 || (Math.abs(z) < 9 && x > -28 && x < 30)) return 0
  for (const b of HUB_BUILDINGS) {
    const [lx, lz] = rotateXZ(x, z, b.x, b.z, -b.angle)
    if (Math.abs(lx - b.x) < b.w / 2 + 2.5 && Math.abs(lz - b.z) < b.d / 2 + 2.5) return 0
  }
  let h = 0
  for (const [cx, cz, radius, height] of [[-24, 29, 7, .45], [30, -32, 8, .55], [-39, -15, 6, .3], [13, -36, 6, .35]]) {
    const t = Math.max(0, 1 - Math.hypot(x - cx, z - cz) / radius)
    h += height * t * t * (3 - 2 * t)
  }
  return h
}
