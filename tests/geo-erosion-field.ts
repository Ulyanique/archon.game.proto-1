// Кэш поправок эрозии: без готовых участков — natural; с четырьмя готовыми — natural + поправка;
// на шве без скачка; повторное вычисление не меняет результат; детерминизм.
import assert from 'node:assert/strict'
import { ErosionField } from '../src/engine/geography/erosion-field'
import { naturalHeightAt } from '../src/engine/terrain/natural'

const grid = { step: 64, originX: 0, originZ: 0 }
const make = () =>
  new ErosionField({ grid, cell: 4, naturalAt: naturalHeightAt, erosion: { droplets: 6000, maxSteps: 60, seed: 1 } })

function main() {
  // 1. Без готовых участков возвращается natural.
  const f = make()
  const p = [40, 30] as const
  assert.equal(f.deltaAt(p[0], p[1]), null, 'участки не готовы')
  assert.equal(f.heightAt(p[0], p[1]), naturalHeightAt(p[0], p[1]), 'откат к natural')

  // 2. Четыре участка вокруг точки готовы — поправка есть, высота отличается от natural (если эрозия что-то сделала).
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) f.computeTile(i, j)
  const d = f.deltaAt(p[0], p[1])
  assert.ok(d !== null, 'поправка есть')
  assert.ok(Math.abs(f.heightAt(p[0], p[1]) - (naturalHeightAt(p[0], p[1]) + d!)) < 1e-9, 'высота = natural + поправка')

  // 3. Непрерывность внутри готовой области: шаг 0.05 м — скачка нет (поправка C0).
  let maxJump = 0
  for (let x = 1; x < 60; x += 0.05) {
    const a = f.deltaAt(x, 30), b = f.deltaAt(x + 0.05, 30)
    assert.ok(a !== null && b !== null, 'вся область готова')
    maxJump = Math.max(maxJump, Math.abs(b! - a!))
  }
  assert.ok(maxJump < 0.02, `нет скачка внутри: ${maxJump.toFixed(4)} м за 0.05 м`)

  // 4. Повторное вычисление участка не меняет результат.
  const before = f.deltaAt(p[0], p[1])
  f.computeTile(0, 0)
  assert.equal(f.deltaAt(p[0], p[1]), before, 'повтор не меняет')

  // 5. Детерминизм: отдельный кэш с теми же параметрами даёт тот же результат.
  const g = make()
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) g.computeTile(i, j)
  assert.equal(g.deltaAt(p[0], p[1]), d, 'одинаковые параметры — одинаковый результат')

  console.log(`geo-erosion-field: ok (поправка в точке ${d!.toFixed(3)} м, максимальный скачок ${maxJump.toFixed(4)} м за 0.05 м)`)
}

main()
