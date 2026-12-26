import { landWeights } from './map'
import type { Land } from './types'

/** Оттенок земли ландшафта: множитель поверх рисунка песка и камня; 0.47 — без изменения. */
const TINTS: Record<Land, readonly [number, number, number]> = {
  steppe: [0.47, 0.47, 0.44],
  mesa: [0.53, 0.45, 0.39],
  dunes: [0.5, 0.47, 0.42],
  craters: [0.44, 0.43, 0.43],
  salt: [0.5, 0.5, 0.49],
  deadwood: [0.44, 0.44, 0.38],
}

/** Сдвигает цвет земли к ландшафту. В степи остаётся прежний рисунок мха и осадочных полос. */
export function landTint(x: number, z: number, out: [number, number, number]) {
  const weights = landWeights(x, z)
  for (const land of ['mesa', 'dunes', 'craters', 'salt', 'deadwood'] as const) {
    const weight = weights[land] * 0.82
    if (weight > 0) for (let axis = 0; axis < 3; axis++) out[axis] += (TINTS[land][axis]! - out[axis]!) * weight
  }
}

/**
 * Доли поверхностей для шейдера земли: дюны, соль, пепел и слоистая порода столов.
 * Пепел и лесная подстилка делят один канал со знаком: на их границе обе сходят на нет.
 * Порода записана наоборот: у сетки без этого атрибута WebGL подставляет (0, 0, 0, 1) — обычную землю.
 */
export function landSurface(x: number, z: number, out: Float32Array, at: number) {
  const { dunes, salt, craters, mesa, deadwood } = landWeights(x, z)
  out[at] = dunes; out[at + 1] = salt; out[at + 2] = craters - deadwood; out[at + 3] = 1 - mesa
}
/** Атрибут для готовых точек: вырезка шахты и тоннеля добавляет свои вершины. */
export function landSurfaceFor(positions: ArrayLike<number>, ox = 0, oz = 0) {
  const count = positions.length / 3, out = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) landSurface(positions[i * 3]! + ox, positions[i * 3 + 2]! + oz, out, i * 4)
  return out
}
