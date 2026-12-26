// Участки эрозии для чанка: покрывают все точки чанка, без дубликатов, чанк ждёт готовности всех участков.
import assert from 'node:assert/strict'
import { tilesAt } from '../src/engine/geography/erosion-blend'
import { chunkErosionReady, tilesForChunk } from '../src/engine/geography/erosion-schedule'

const grids = [{ step: 64, originX: 0, originZ: 0 }, { step: 40, originX: 7, originZ: -11 }]
const SIZE = 64

function main() {
  // 1. Каждая точка чанка покрыта участками из списка чанка (случайные точки; на сетке шага 40 чанк пересекает границы решётки).
  for (const grid of grids)
  for (let cx = -2; cx <= 2; cx++)
    for (let cz = -2; cz <= 2; cz++) {
      const list = tilesForChunk(cx, cz, SIZE, grid)
      const keys = new Set(list.map((t) => `${t.i},${t.j}`))
      assert.equal(keys.size, list.length, 'без дубликатов')
      for (let k = 0; k < 300; k++) {
        const x = cx * SIZE + ((k * 37) % 1000) / 1000 * SIZE
        const z = cz * SIZE + ((k * 91) % 1000) / 1000 * SIZE
        for (const t of tilesAt(x, z, grid)) assert.ok(keys.has(`${t.i},${t.j}`), `точка (${x.toFixed(1)}, ${z.toFixed(1)}) покрыта участком ${t.i},${t.j} чанка (${cx},${cz})`)
      }
      assert.ok(list.length <= 16, `у чанка не больше 16 участков (${list.length})`)
    }
  const grid = grids[0]

  // 2. Готовность: чанк готов только когда все его участки готовы.
  const list = tilesForChunk(0, 0, SIZE, grid)
  const readySet = new Set<string>()
  const isReady = (i: number, j: number) => readySet.has(`${i},${j}`)
  assert.equal(chunkErosionReady(0, 0, SIZE, grid, isReady), false, 'пусто — не готов')
  for (const t of list.slice(0, -1)) readySet.add(`${t.i},${t.j}`)
  assert.equal(chunkErosionReady(0, 0, SIZE, grid, isReady), false, 'один участок не готов — чанк ждёт')
  readySet.add(`${list[list.length - 1].i},${list[list.length - 1].j}`)
  assert.equal(chunkErosionReady(0, 0, SIZE, grid, isReady), true, 'все участки готовы — чанк готов')

  console.log('geo-erosion-schedule: ok (покрытие точек чанка, без дубликатов, ожидание всех участков)')
}

main()
