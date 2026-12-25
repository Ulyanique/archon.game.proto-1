// Гидравлическая эрозия на сетке: детерминизм, отсутствие NaN, нулевые капли ничего не меняют,
// пики понижаются, наносы откладываются, края сетки не ломают расчёт.
import assert from 'node:assert/strict'
import { erodeHeightfield } from '../src/engine/geography/erosion'

const N = 64

// Наклонная плоскость с шумным рельефом: детерминированная функция без внешних зависимостей.
function terrain(seed: number): Float32Array {
  const h = new Float32Array(N * N)
  let a = seed | 0
  const rnd = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const bump = new Float32Array(N * N)
  for (let i = 0; i < bump.length; i++) bump[i] = rnd()
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      // Гора в центре, плавные холмы и уклон на юг.
      const cx = x - N / 2, cy = y - N / 2
      const peak = 40 * Math.exp(-(cx * cx + cy * cy) / 200)
      const hills = 3 * Math.sin(x * 0.4) * Math.cos(y * 0.3)
      h[y * N + x] = peak + hills + (N - y) * 0.2 + bump[y * N + x] * 0.5
    }
  return h
}

function main() {
  const src = terrain(3)
  const peakBefore = Math.max(...src)

  // 1. Нулевое число капель: сетка не меняется.
  const none = erodeHeightfield(src, N, { droplets: 0 })
  assert.deepEqual(Array.from(none.heights), Array.from(src), 'без капель сетка та же')
  assert.equal(none.stats.totalWork, 0)

  // 2. Детерминизм: тот же seed и параметры дают байт-в-байт тот же результат.
  const a = erodeHeightfield(src, N, { droplets: 4000, seed: 9 })
  const b = erodeHeightfield(src, N, { droplets: 4000, seed: 9 })
  assert.deepEqual(Array.from(a.heights), Array.from(b.heights), 'одинаковый seed — одинаковый результат')
  const c = erodeHeightfield(src, N, { droplets: 4000, seed: 10 })
  assert.notDeepEqual(Array.from(a.heights), Array.from(c.heights), 'другой seed меняет результат')

  // 3. Исходный массив не меняется.
  assert.equal(src[0], terrain(3)[0], 'вход не мутирован')

  // 4. Нет NaN и бесконечностей.
  for (const v of a.heights) assert.ok(Number.isFinite(v), 'значения конечны')

  // 5. Эрозия работает: вырезы есть, пик понижен, русла образуются (есть и вырез, и отложение).
  const r = erodeHeightfield(src, N, { droplets: 20000, seed: 3 })
  assert.ok(r.stats.totalWork > 0, 'эрозия что-то сделала')
  assert.ok(r.stats.maxCut > 0, 'есть вырезы')
  assert.ok(r.stats.maxFill > 0, 'есть отложения')
  assert.ok(Math.max(...r.heights) < peakBefore, `пик понижен: было ${peakBefore.toFixed(1)}, стало ${Math.max(...r.heights).toFixed(1)}`)
  assert.ok(r.stats.completed > 0, 'капли доходят до конца пути')

  // 6. Эрозия не создаёт ям ниже самой низкой точки исходной сетки больше, чем на вырез за одну каплю.
  const lowestBefore = Math.min(...src)
  assert.ok(Math.min(...r.heights) > lowestBefore - 5, 'дно не провалилось неправдоподобно')

  console.log(
    `geo-erosion: ok (работа ${r.stats.totalWork.toFixed(0)}, вырез до ${r.stats.maxCut.toFixed(2)} м, отложение до ${r.stats.maxFill.toFixed(2)} м, капель дошло ${r.stats.completed})`,
  )
}

main()
