// Склейка поправок эрозии: веса в сумме 1, одинаковые поправки дают ту же поправку, итог непрерывен на швах.
import assert from 'node:assert/strict'
import { blendedDelta, hat, tilesAt, type TileGrid } from '../src/engine/geography/erosion-blend'

const grid: TileGrid = { step: 64, originX: 0, originZ: 0 }

function main() {
  // 1. Разбиение единицы: сумма весов участков в любой точке равна 1.
  let worst = 0
  for (let k = 0; k < 2000; k++) {
    const x = (k * 37.3) % 640 - 100, z = (k * 91.7) % 640 - 100
    const sum = tilesAt(x, z, grid).reduce((a, t) => a + t.w, 0)
    worst = Math.max(worst, Math.abs(sum - 1))
  }
  assert.ok(worst < 1e-9, `сумма весов 1, отклонение ${worst}`)

  // 2. Одинаковые поправки дают ту же поправку (при любом весе).
  const same = () => 2.5
  for (const [x, z] of [[10, 20], [63.9, 0.1], [-17, 130]] as const) {
    assert.ok(Math.abs(blendedDelta(x, z, grid, same) - 2.5) < 1e-9, 'одинаковые поправки склеиваются без изменений')
  }

  // 3. Непрерывность на шве: поправки разных участков (разные по форме), шаг 0.05 м — скачка нет.
  const deltaOf = (i: number, j: number, x: number, z: number) =>
    4 * Math.sin(0.11 * x + 3 * i) * Math.cos(0.07 * z + 5 * j) - 2 * (i - j)
  let maxJump = 0
  for (let x = 0; x < 640; x += 0.05) {
    const a = blendedDelta(x, 33, grid, deltaOf), b = blendedDelta(x + 0.05, 33, grid, deltaOf)
    maxJump = Math.max(maxJump, Math.abs(b - a))
  }
  // Поправки ограничены ~±6 м на длине 0.05 м; с весами скачок должен быть мал.
  assert.ok(maxJump < 0.5, `на шве нет скачка: максимум ${maxJump.toFixed(4)} м за 0.05 м`)

  // 4. Вес hat: 1 в центре, 0 на расстоянии шага.
  assert.equal(hat(64, 64, 64), 1)
  assert.equal(hat(128, 64, 64), 0)

  console.log(`geo-erosion-blend: ok (сумма весов ±${worst.toExponential(1)}, максимальный скачок на шве ${maxJump.toFixed(3)} м за 0.05 м)`)
}

main()
