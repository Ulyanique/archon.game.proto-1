import { mergeMeshes, weld, type Point, type PolyMesh } from '../mesh/poly-mesh'
import type { WallOpening, WallShape } from './types'

/** Слоты стены: 0 — тело, 1 — рама и коробка, 2 — стекло. */
export const WALL_SLOTS = ['Стена', 'Рама', 'Стекло'] as const
const EPS = 1e-4

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, slot: number): PolyMesh => {
  const v: Point[] = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]
  return { v, f: [[0, 1, 2, 3], [7, 6, 5, 4], [3, 2, 6, 7], [1, 0, 4, 5], [2, 1, 5, 6], [0, 3, 7, 4]], m: Array(6).fill(slot) }
}

/** Проём обрезается по стене: сломать её размерами нельзя. */
export function clampOpening(wall: WallShape, opening: WallOpening): WallOpening | null {
  const x = Math.max(0, opening.x), y = Math.max(0, opening.y)
  const width = Math.min(wall.length, opening.x + opening.width) - x, height = Math.min(wall.height, opening.y + opening.height) - y
  return width > 0.02 && height > 0.02 ? { ...opening, x, y, width, height } : null
}

/**
 * Замкнутая сетка стены. Начало координат — низ стены в точке начала, стена идёт по +X.
 * Поверхность режется по краям проёмов; внутренние откосы закрываются автоматически.
 */
export function wallMesh(wall: WallShape): PolyMesh {
  const openings = wall.openings.map((item) => clampOpening(wall, item)).filter((item): item is WallOpening => !!item)
  const cuts = (values: number[]) => [...values].sort((a, b) => a - b).filter((value, index, all) => index === 0 || value - all[index - 1] > EPS)
  const xs = cuts([0, wall.length, ...openings.flatMap((o) => [o.x, o.x + o.width])])
  const ys = cuts([0, wall.height, ...openings.flatMap((o) => [o.y, o.y + o.height])])
  const solid = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= xs.length - 1 || j >= ys.length - 1) return false
    const x = (xs[i] + xs[i + 1]) / 2, y = (ys[j] + ys[j + 1]) / 2
    return !openings.some((o) => x > o.x && x < o.x + o.width && y > o.y && y < o.y + o.height)
  }
  const half = wall.thickness / 2
  const mesh: PolyMesh = { v: [], f: [], m: [] }
  const quad = (a: Point, b: Point, c: Point, d: Point) => { const base = mesh.v.length; mesh.v.push(a, b, c, d); mesh.f.push([base, base + 1, base + 2, base + 3]); mesh.m!.push(0) }
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    if (!solid(i, j)) continue
    const [x0, x1, y0, y1] = [xs[i], xs[i + 1], ys[j], ys[j + 1]]
    quad([x0, y0, half], [x1, y0, half], [x1, y1, half], [x0, y1, half])
    quad([x1, y0, -half], [x0, y0, -half], [x0, y1, -half], [x1, y1, -half])
    if (!solid(i - 1, j)) quad([x0, y0, -half], [x0, y0, half], [x0, y1, half], [x0, y1, -half])
    if (!solid(i + 1, j)) quad([x1, y0, half], [x1, y0, -half], [x1, y1, -half], [x1, y1, half])
    if (!solid(i, j - 1)) quad([x0, y0, -half], [x1, y0, -half], [x1, y0, half], [x0, y0, half])
    if (!solid(i, j + 1)) quad([x0, y1, half], [x1, y1, half], [x1, y1, -half], [x0, y1, -half])
  }
  const parts: PolyMesh[] = [weld(mesh)]
  for (const o of openings) {
    if (o.kind === 'hole') continue
    const t = Math.min(0.07, o.width / 6, o.height / 6), depth = half + 0.02
    const x1 = o.x + o.width, y1 = o.y + o.height
    parts.push(box(o.x, o.y, -depth, o.x + t, y1, depth, 1), box(x1 - t, o.y, -depth, x1, y1, depth, 1), box(o.x + t, y1 - t, -depth, x1 - t, y1, depth, 1))
    if (o.kind === 'window') {
      parts.push(box(o.x + t, o.y, -depth - 0.03, x1 - t, o.y + t, depth + 0.03, 1))
      const middle = o.x + o.width / 2
      if (o.width > 0.9) parts.push(box(middle - t / 3, o.y + t, -0.03, middle + t / 3, y1 - t, 0.03, 1))
      parts.push(box(o.x + t, o.y + t, -0.006, x1 - t, y1 - t, 0.006, 2))
    }
  }
  return mergeMeshes(parts)
}
