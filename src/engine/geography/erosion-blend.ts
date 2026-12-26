/**
 * Склейка поправок эрозии с соседних участков без швов.
 *
 * Каждый участок считает эрозию независимо на своей области и отдаёт поправку (delta).
 * Независимые участки в зоне перекрытия расходятся (замер: до 8–11 м), поэтому их напрямую не склеить.
 * Здесь итоговая поправка — взвешенная сумма поправок: веса — «шапочки» (hat-функции) с шагом S.
 * По одной оси Σ_i hat_i(x) = 1 для любого x, по двум — произведение таких сумм. Поэтому итог непрерывен
 * по построению, а при одинаковых поправках даёт ту же поправку.
 *
 * Модуль чистый: участок задаётся центром и размером; поправка — функция (x, z) → метры.
 */
export interface TileGrid {
  /** Шаг сетки участков, м. Участок покрывает центр ± step (ширина 2·step). */
  step: number
  /** Начало первого участка по X (индекс i = 0 при x0), м. */
  originX: number
  originZ: number
}

/** Hat-вес участка с центром c: 1 в центре, 0 на расстоянии step. */
export function hat(x: number, c: number, step: number): number {
  return Math.max(0, 1 - Math.abs(x - c) / step)
}

/** Индексы участков, чьи hat-функции ненулевы в точке (x, z): не больше четырёх. */
export function tilesAt(x: number, z: number, grid: TileGrid): { i: number; j: number; w: number }[] {
  const out: { i: number; j: number; w: number }[] = []
  const u = (x - grid.originX) / grid.step
  const v = (z - grid.originZ) / grid.step
  const i0 = Math.floor(u), j0 = Math.floor(v)
  for (let i = i0; i <= i0 + 1; i++)
    for (let j = j0; j <= j0 + 1; j++) {
      const wx = Math.max(0, 1 - Math.abs(u - i)), wz = Math.max(0, 1 - Math.abs(v - j))
      const w = wx * wz
      if (w > 0) out.push({ i, j, w })
    }
  return out
}

/** Центр участка (i, j) в мировых координатах. */
export function tileCenter(i: number, j: number, grid: TileGrid): [number, number] {
  return [grid.originX + i * grid.step, grid.originZ + j * grid.step]
}

/**
 * Итоговая поправка в точке: Σ w_ij · delta_ij(x, z). delta — поправка участка (i, j), уже посчитанная
 * на его области. Вне областей участков поправки нет (сумма весов 0 не возникает: сетка покрывает плоскость).
 */
export function blendedDelta(
  x: number,
  z: number,
  grid: TileGrid,
  deltaOf: (i: number, j: number, x: number, z: number) => number,
): number {
  let sum = 0
  for (const t of tilesAt(x, z, grid)) sum += t.w * deltaOf(t.i, t.j, x, z)
  return sum
}
