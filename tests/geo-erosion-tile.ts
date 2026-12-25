// Поправка участка эрозии: проверка входа (отказ, а не мусор), размеры, детерминизм.
import assert from 'node:assert/strict'
import { computeErosionTile, MAX_TILE_CELLS, validateErosionTile, type ErosionTileSpec } from '../src/engine/geography/erosion-tile'

const base: ErosionTileSpec = { i: 1, j: -2, grid: { step: 64, originX: 0, originZ: 0 }, cell: 4, erosion: { droplets: 800, seed: 1 } }

function rejects(spec: Partial<ErosionTileSpec>, why: string) {
  assert.throws(() => validateErosionTile({ ...base, ...spec }), /erosion-tile/, why)
}

function main() {
  // 1. Некорректный вход отвергается.
  rejects({ cell: 0 }, 'шаг клетки 0')
  rejects({ cell: Number.NaN }, 'шаг клетки NaN')
  rejects({ grid: { step: 0, originX: 0, originZ: 0 } }, 'шаг сетки 0')
  rejects({ grid: { step: 64, originX: Number.POSITIVE_INFINITY, originZ: 0 } }, 'начало бесконечно')
  rejects({ i: 0.5 }, 'дробный индекс')
  rejects({ cell: 0.1 }, `участок больше лимита ${MAX_TILE_CELLS} клеток`)
  rejects({ grid: { step: 2, originX: 0, originZ: 0 }, cell: 4 }, 'участок меньше 4 клеток')

  // 2. Корректный вход: размеры и границы.
  const r = computeErosionTile(base)
  assert.equal(r.n, 32)
  assert.equal(r.delta.length, r.n * r.n)
  assert.equal(r.x0, 1 * 64 - 64, 'левый край участка (i=1)')
  assert.equal(r.z0, -2 * 64 - 64, 'нижний край участка (j=-2)')
  for (const v of r.delta) assert.ok(Number.isFinite(v), 'поправка конечна')

  // 3. Детерминизм: тот же вход — тот же результат; другой индекс — другой.
  const again = computeErosionTile(base)
  assert.deepEqual(Array.from(again.delta), Array.from(r.delta), 'детерминизм')
  const other = computeErosionTile({ ...base, i: 2 })
  assert.notDeepEqual(Array.from(other.delta), Array.from(r.delta), 'другой участок — другая поправка')

  console.log(`geo-erosion-tile: ok (${r.n}×${r.n} клеток, отказ при 7 видах плохого входа, детерминизм)`)
}

main()
