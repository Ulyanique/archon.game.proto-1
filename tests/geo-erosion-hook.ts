// Крючок подмены базовой высоты в heightAt: по умолчанию не меняет результат; подмена применяется точно; сброс работает.
import assert from 'node:assert/strict'
import { mineApronHeight } from '../src/engine/subsurface/layout'
import { roadbedHeight } from '../src/engine/roads/earthworks'
import { naturalHeightAt } from '../src/engine/terrain/natural'
import { heightAt } from '../src/engine/terrain/height'
import { setBaseHeightOverride, baseHeightOverride, baseHeightAt } from '../src/engine/terrain/base-override'
import { ErosionField } from '../src/engine/geography/erosion-field'
import { computeErosionTile } from '../src/engine/geography/erosion-tile'

const points: [number, number][] = [[10, 20], [-150, 80], [333, -210], [1200, 640], [-600, -900]]

function main() {
  assert.equal(baseHeightOverride(), null, 'по умолчанию подмены нет')

  // 1. Без подмены: heightAt = mineApronHeight(roadbedHeight(natural)).
  for (const [x, z] of points) {
    const expect = mineApronHeight(x, z, roadbedHeight(x, z, naturalHeightAt(x, z)))
    assert.equal(heightAt(x, z), expect, `без подмены совпадает (${x}, ${z})`)
  }

  // 2. Подмена, отвечающая null: поведение как без подмены.
  setBaseHeightOverride(() => null)
  for (const [x, z] of points) assert.equal(heightAt(x, z), mineApronHeight(x, z, roadbedHeight(x, z, naturalHeightAt(x, z))), 'null — natural')

  // 3. Подмена +5 м: heightAt точно равен формуле с подменённой базой (крючок реально используется).
  const calls: [number, number][] = []
  setBaseHeightOverride((x, z) => {
    calls.push([x, z])
    return naturalHeightAt(x, z) + 5
  })
  for (const [x, z] of points) {
    assert.equal(heightAt(x, z), mineApronHeight(x, z, roadbedHeight(x, z, naturalHeightAt(x, z) + 5)), `подмена применена (${x}, ${z})`)
  }
  assert.equal(calls.length, points.length, 'подмену вызвали по разу на точку')

  // 4. Сброс возвращает прежнее поведение. Общая база (дороги, гавань) видит ту же подмену, что и heightAt.
  setBaseHeightOverride(null)
  for (const [x, z] of points) assert.equal(baseHeightAt(x, z), naturalHeightAt(x, z), 'без подмены база = natural')
  setBaseHeightOverride((x, z) => naturalHeightAt(x, z) + 3)
  for (const [x, z] of points) assert.equal(baseHeightAt(x, z), naturalHeightAt(x, z) + 3, 'с подмене база = подмена')
  setBaseHeightOverride(null)
  for (const [x, z] of points) assert.equal(heightAt(x, z), mineApronHeight(x, z, roadbedHeight(x, z, naturalHeightAt(x, z))), 'после сброса natural')

  // 5. Вставка готового участка: после вставки четырёх участков поправка есть; повторная вставка заменяет.
  const grid = { step: 32, originX: 0, originZ: 0 }
  const spec = (i: number, j: number) => ({ i, j, grid, cell: 4, erosion: { droplets: 600, seed: 1 } })
  const f = new ErosionField({ grid, cell: 4, erosion: { droplets: 600, seed: 1 } })
  assert.equal(f.deltaAt(10, 10), null, 'участков нет')
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) f.insertTile(computeErosionTile(spec(i, j)), i, j)
  assert.ok(f.deltaAt(10, 10) !== null, 'после вставки четырёх участков поправка есть')
  const first = f.deltaAt(10, 10)
  f.insertTile(computeErosionTile({ ...spec(0, 0), erosion: { droplets: 0 } }), 0, 0)
  assert.notEqual(f.deltaAt(10, 10), first, 'повторная вставка заменяет участок')

  console.log('geo-erosion-hook: ok (без подмены — как раньше, подмена применяется точно, сброс, вставка участков)')
}

main()
