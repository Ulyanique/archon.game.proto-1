import { cellCenter, navLineClear } from './walkability'

export function reconstruct(came: Map<string, string>, gx: number, gz: number, toX: number, toZ: number): [number, number][] {
  const pts: [number, number][] = [[toX, toZ]]
  let k = gx + ',' + gz
  let guard = 0
  while (came.has(k) && guard++ < 20000) {
    k = came.get(k)!
    const [cx, cz] = k.split(',').map(Number)
    pts.push([cellCenter(cx), cellCenter(cz)])
  }
  pts.reverse()
  return smoothPath(pts)
}

/** Убираем лишние точки: режем путь по прямой, где это возможно */
export function smoothPath(pts: [number, number][]): [number, number][] {
  if (pts.length <= 2) return pts
  const out: [number, number][] = [pts[0]]
  let i = 0
  while (i < pts.length - 1) {
    let j = pts.length - 1
    while (j > i + 1 && !navLineClear(pts[i][0], pts[i][1], pts[j][0], pts[j][1])) j--
    out.push(pts[j])
    i = j
  }
  return out
}
