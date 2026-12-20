import type { B } from '../builder'
import type { Gap } from '../types'

export function siteWall(this: B, axis: 'x' | 'z', fixed: number, from: number, to: number, h: number, t: number, mat: string, gaps: Gap[] = []) {
  const gs = [...gaps].sort((a, b) => a.c - b.c)
  let cur = from
  const seg = (a: number, b: number, y0: number, y1: number) => {
    if (b - a < 0.05 || y1 - y0 < 0.05) return
    const cx = (a + b) / 2,
      cy = (y0 + y1) / 2
    if (axis === 'x') this.box(cx, cy, fixed, b - a, y1 - y0, t, mat)
    else this.box(fixed, cy, cx, t, y1 - y0, b - a, mat)
  }
  for (const g of gs) {
    seg(cur, g.c - g.w / 2, 0, h)
    if ((g.bottom ?? 0) > 0) seg(g.c - g.w / 2, g.c + g.w / 2, 0, g.bottom!)
    if ((g.top ?? 2.8) < h) seg(g.c - g.w / 2, g.c + g.w / 2, g.top ?? 2.8, h)
    cur = g.c + g.w / 2
  }
  seg(cur, to, 0, h)
}

export function siteBuilding(
  this: B,
  lx: number,
  lz: number,
  w: number,
  d: number,
  h: number,
  door: 'n' | 's' | 'e' | 'w' | null,
  mat = 'concrete',
  o: any = {},
) {
  const start = this.specs.length
  const t = o.t ?? 0.5,
    dw = o.doorW ?? 2.6,
    dh = o.doorH ?? 2.8
  const gapFor = (side: string): Gap[] => {
    const g: Gap[] = door === side ? [{ c: side === 'n' || side === 's' ? lx : lz, w: dw, top: dh }] : []
    for (const x of o.gaps?.[side] ?? []) g.push(x)
    return g
  }
  if (!o.skip?.n) this.wall('x', lz - d / 2, lx - w / 2, lx + w / 2, h, t, mat, gapFor('n'))
  if (!o.skip?.s) this.wall('x', lz + d / 2, lx - w / 2, lx + w / 2, h, t, mat, gapFor('s'))
  if (!o.skip?.w) this.wall('z', lx - w / 2, lz - d / 2, lz + d / 2, h, t, mat, gapFor('w'))
  if (!o.skip?.e) this.wall('z', lx + w / 2, lz - d / 2, lz + d / 2, h, t, mat, gapFor('e'))
  if (o.roof !== false) this.box(lx, h + 0.15, lz, w + 0.6, 0.3, d + 0.6, o.roofMat ?? 'concrete2')
  if (o.floor !== false) this.box(lx, 0.05, lz, w, 0.1, d, 'concrete2')
  if (this.s.type === 'hub')
    this.hubShells.push({
      x: lx,
      z: lz,
      w,
      d,
      h,
      door,
      material: mat,
      options: o,
      specs: this.specs.slice(start),
    })
}
