// Очередь мешинга по кускам: бюджет времени, порядок, отмена, совпадение с полным мешингом.
import assert from 'node:assert/strict'
import { surfaceNetsChunked, type SdfGrid } from '../src/engine/volume/surface-nets'
import { VolumeMeshQueue } from '../src/engine/volume/mesh-queue'

function sphereGrid(n: number, cell: number, r: number): SdfGrid {
  const half = ((n - 1) * cell) / 2
  const origin: [number, number, number] = [-half, -half, -half]
  const values = new Float32Array(n * n * n)
  for (let z = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++)
        values[x + n * (y + n * z)] = Math.hypot(origin[0] + x * cell, origin[1] + y * cell, origin[2] + z * cell) - r
  return { nx: n, ny: n, nz: n, cell, origin, values }
}

const grid = sphereGrid(50, 0.25, 4)

// 1. Задание, доведённое до конца, совпадает с мешингом целиком.
{
  const q = new VolumeMeshQueue(() => 0)
  q.enqueue('a', grid, 8)
  let pumps = 0
  while (q.take('a') === null && pumps < 1000) {
    q.pump(0)
    pumps++
  }
  assert.ok(pumps > 1, 'при нулевом бюджете мешинг идёт по кускам, а не целиком')
  // Результат уже выдан take(); пересчитаем и сравним напрямую.
  q.enqueue('b', grid, 8)
  while (q.stats().queued > 0) q.pump(0)
  const mesh = q.take('b')!
  const whole = surfaceNetsChunked(grid, 8)
  assert.equal(mesh.indices.length, whole.indices.length)
  assert.equal(mesh.positions.length, whole.positions.length)
}

// 2. Нулевой бюджет: за вызов ровно один кусок (прогресс есть всегда).
{
  const q = new VolumeMeshQueue(() => 0)
  q.enqueue('c', grid, 8)
  assert.equal(q.pump(0), 1)
  assert.equal(q.stats().lastPumpChunks, 1)
}

// 3. Большой бюджет и часы, которые не идут: заданию хватает одного вызова.
{
  const q = new VolumeMeshQueue(() => 0)
  q.enqueue('d', grid, 8)
  q.pump(1e9)
  assert.equal(q.stats().queued, 0)
  assert.ok(q.take('d') !== null)
}

// 4. Бюджет по часам: часы идут на 5 мс при каждом чтении, бюджет 4 мс, поэтому за вызов
// строится ровно один кусок и очередь останавливается сразу после превышения бюджета.
{
  let t = 0
  const q = new VolumeMeshQueue(() => (t += 5))
  q.enqueue('e', grid, 8)
  assert.equal(q.pump(4), 1, 'бюджет превышен после первого куска')
  const total = q.stats().chunksDone
  assert.ok(total === 1 && q.stats().queued === 1)
  // Бюджет 1e9 добивает задание за один вызов.
  assert.ok(q.pump(1e9) > 1)
  assert.equal(q.stats().queued, 0)
  assert.ok(q.take('e') !== null)
}

// 5. Отмена удаляет задание; результат не появляется.
{
  const q = new VolumeMeshQueue(() => 0)
  q.enqueue('f', grid, 8)
  q.pump(0)
  q.cancel('f')
  assert.equal(q.stats().queued, 0)
  assert.equal(q.take('f'), null)
}

// 6. Повторный enqueue с тем же id заменяет старое задание.
{
  const q = new VolumeMeshQueue(() => 0)
  q.enqueue('g', grid, 8)
  q.enqueue('g', grid, 16)
  assert.equal(q.stats().queued, 1)
  while (q.stats().queued > 0) q.pump(1e9)
  const mesh = q.take('g')!
  assert.equal(mesh.indices.length, surfaceNetsChunked(grid, 16).indices.length)
}

// 7. Порядок: задания идут по очереди, второе не начинается раньше первого.
{
  const q = new VolumeMeshQueue(() => 0)
  q.enqueue('first', grid, 8)
  q.enqueue('second', grid, 8)
  while (q.take('first') === null) q.pump(0)
  assert.equal(q.take('second'), null, 'второе задание ещё не готово')
  while (q.take('second') === null) q.pump(0)
}

// 8. Пустое поле: задание сразу готово, очередь пуста.
{
  const q = new VolumeMeshQueue(() => 0)
  q.enqueue('empty', { nx: 1, ny: 1, nz: 1, cell: 1, origin: [0, 0, 0], values: new Float32Array(1) }, 8)
  assert.equal(q.stats().queued, 0)
  const mesh = q.take('empty')!
  assert.equal(mesh.indices.length, 0)
}

console.log('volume-mesh-queue: ok', JSON.stringify(new VolumeMeshQueue(() => 0).stats()))
