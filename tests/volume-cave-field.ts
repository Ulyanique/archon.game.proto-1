// Реестр объёмных пещер: детерминизм, плотность, полоса глубин, исключение штольни, авторские области, мешинг.
import assert from 'node:assert/strict'
import { MINE, aboveMine } from '../src/engine/subsurface/layout'
import { CAVE_BAND, CAVE_BLOCK, CAVE_MINE_PAD, caveRockMesh, caveSdfAt, proceduralCave, proceduralCaveSdf, type AuthoredCave, type CaveWorld } from '../src/engine/volume/cave-field'
import type { SdfGrid } from '../src/engine/volume/surface-nets'

// Сфера пустоты как авторская область.
function authoredSphere(id: string, cx: number, cy: number, cz: number, r: number, half: number, cell: number): AuthoredCave {
  const n = Math.round((2 * half) / cell) + 1
  const origin: [number, number, number] = [cx - half, cy - half, cz - half]
  const values = new Float32Array(n * n * n)
  for (let z = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++)
        values[x + n * (y + n * z)] = Math.hypot(origin[0] + x * cell - cx, origin[1] + y * cell - cy, origin[2] + z * cell - cz) - r
  const field: SdfGrid = { nx: n, ny: n, nz: n, cell, origin, values }
  return { id, min: [cx - half, cy - half, cz - half], max: [cx + half, cy + half, cz + half], field }
}

// 1. Детерминизм: один seed — одинаковые пещеры; разные seed — разные.
{
  const a = proceduralCave(7, 3, -2)
  const b = proceduralCave(7, 3, -2)
  assert.deepEqual(a, b)
  let differs = false
  for (let s = 1; s < 20 && !differs; s++) {
    if (JSON.stringify(proceduralCave(s, 3, -2)) !== JSON.stringify(proceduralCave(s + 1, 3, -2))) differs = true
  }
  assert.ok(differs, 'разные seed дают разные пещеры')
}

// 2. Плотность: около 35 % блоков содержат пещеру (допуск на выборку 400 блоков).
{
  let withCave = 0
  const total = 400
  for (let i = 0; i < total; i++) if (proceduralCave(42, i % 20, Math.floor(i / 20))) withCave++
  const share = withCave / total
  assert.ok(share > 0.27 && share < 0.43, `доля блоков с пещерой ${share.toFixed(2)}`)
}

// 3. Полоса глубин: вне подземной полосы пустоты нет.
{
  const world: CaveWorld = { seed: 42, authored: [] }
  for (let bx = 0; bx < 10; bx++)
    for (let bz = 0; bz < 10; bz++) {
      const x = bx * CAVE_BLOCK + 40, z = bz * CAVE_BLOCK + 40
      assert.equal(caveSdfAt(world, x, CAVE_BAND.top + 1, z), Infinity, 'над полосой пустоты нет')
      assert.equal(caveSdfAt(world, x, CAVE_BAND.bottom - 1, z), Infinity, 'под полосой пустоты нет')
    }
}

// 4. Зона штольни: процедурных пещер внутри footprint с запасом нет, хотя по миру они есть.
{
  let outsideCaves = 0
  let insideSamples = 0
  for (let seed = 1; seed <= 6; seed++) {
    for (let x = MINE.x - 60; x <= MINE.x + 60; x += 3)
      for (let z = MINE.z - 230; z <= MINE.z + 30; z += 3) {
        const y = -35
        const d = proceduralCaveSdf(seed, x, y, z)
        if (aboveMine(x, z, CAVE_MINE_PAD)) {
          insideSamples++
          assert.equal(d, Infinity, `в зоне штольни пещеры быть не должно: (${x}, ${z}) seed ${seed}`)
        } else if (d < 0) outsideCaves++
      }
  }
  assert.ok(insideSamples > 0, 'зона штольни проверена')
  assert.ok(outsideCaves > 0, 'вне зоны штольни процедурные пещеры есть')
}

// 5. Авторская область поверх процедурной: пустота там, где автор её нарисовал, и только там.
{
  const seed = 42
  const cx = 500, cy = -30, cz = 500, r = 4
  const world: CaveWorld = { seed, authored: [authoredSphere('hall', cx, cy, cz, r, 6, 0.25)] }
  assert.ok(caveSdfAt(world, cx, cy, cz) < 0, 'в центре авторской пещеры пустота')
  assert.ok(caveSdfAt(world, cx, cy, cz) < -r + 0.2, 'глубина близка к радиусу')
  // За пределами области поле совпадает с процедурным.
  const far = [cx + 50, cy, cz + 50] as const
  assert.equal(caveSdfAt(world, far[0], far[1], far[2]), proceduralCaveSdf(seed, far[0], far[1], far[2]))
}

// 6. Мешинг породы вокруг авторской пещеры: поверхность замкнута, объём пустоты совпадает с шаром.
{
  const cave = authoredSphere('room', 0, -30, 0, 4, 6, 0.25)
  const world: CaveWorld = { seed: 42, authored: [cave] }
  const mesh = caveRockMesh(world, [-8, -38, -8], 0.25, 65, 8)
  const edges = new Map<string, number>()
  for (let t = 0; t < mesh.indices.length; t += 3)
    for (let e = 0; e < 3; e++) {
      const a = mesh.indices[t + e], b = mesh.indices[t + ((e + 1) % 3)]
      const key = a < b ? `${a}_${b}` : `${b}_${a}`
      edges.set(key, (edges.get(key) ?? 0) + 1)
    }
  let open = 0
  for (const c of edges.values()) if (c !== 2) open++
  assert.equal(open, 0, `незамкнутых рёбер у поверхности пещеры: ${open}`)
  // Ни у одной вершины не должно быть координаты вне мешинга: проверяем объём по теореме о дивергенции.
  let vol = 0
  const p = mesh.positions, idx = mesh.indices
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3
    vol += (p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c])) / 6
  }
  const exact = (4 / 3) * Math.PI * 4 ** 3
  assert.ok(Math.abs(Math.abs(vol) - exact) / exact < 0.03, `объём пустоты ${Math.abs(vol).toFixed(1)} ≈ ${exact.toFixed(1)}`)
  // Куски по 8 ячеек дают тот же результат, что одно целое поле (65 узлов = 64 ячейки на кусок).
  const whole = caveRockMesh(world, [-8, -38, -8], 0.25, 65, 65)
  assert.equal(mesh.indices.length, whole.indices.length, 'треугольники кусков совпадают с целым полем')
  assert.equal(mesh.positions.length, whole.positions.length, 'вершины кусков совпадают с целым полем')
}

console.log('volume-cave-field: ok')
