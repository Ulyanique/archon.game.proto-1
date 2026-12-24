// Surface Nets (engine/volume): закрытость, ориентация нормалей, объём и пещера в породе.
import assert from 'node:assert/strict'
import { meshVolume, sampleSdf, surfaceNets, type SdfGrid } from '../src/engine/volume/surface-nets'

function makeGrid(n: number, cell: number, origin: [number, number, number], f: (x: number, y: number, z: number) => number): SdfGrid {
  const values = new Float32Array(n * n * n)
  for (let z = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++)
        values[x + n * (y + n * z)] = f(origin[0] + x * cell, origin[1] + y * cell, origin[2] + z * cell)
  return { nx: n, ny: n, nz: n, cell, origin, values }
}

// Каждое ребро сетки должно быть общим ровно для двух треугольников: поверхность замкнута.
function assertClosed(indices: Uint32Array) {
  const edges = new Map<string, number>()
  for (let t = 0; t < indices.length; t += 3)
    for (let e = 0; e < 3; e++) {
      const a = indices[t + e], b = indices[t + ((e + 1) % 3)]
      const key = a < b ? `${a}_${b}` : `${b}_${a}`
      edges.set(key, (edges.get(key) ?? 0) + 1)
    }
  let bad = 0
  for (const count of edges.values()) if (count !== 2) bad++
  assert.equal(bad, 0, `незамкнутых рёбер: ${bad}`)
}

// Нормали наружу: скалярное произведение с градиентом поля положительно почти везде.
function assertNormalsOutward(mesh: ReturnType<typeof surfaceNets>, g: SdfGrid) {
  let wrong = 0
  const count = mesh.positions.length / 3
  for (let v = 0; v < count; v++) {
    const x = mesh.positions[v * 3], y = mesh.positions[v * 3 + 1], z = mesh.positions[v * 3 + 2]
    const e = g.cell * 0.5
    const gx = sampleSdf(g, x + e, y, z) - sampleSdf(g, x - e, y, z)
    const gy = sampleSdf(g, x, y + e, z) - sampleSdf(g, x, y - e, z)
    const gz = sampleSdf(g, x, y, z + e) - sampleSdf(g, x, y, z - e)
    const dot = gx * mesh.normals[v * 3] + gy * mesh.normals[v * 3 + 1] + gz * mesh.normals[v * 3 + 2]
    if (dot <= 0) wrong++
  }
  assert.equal(wrong, 0, `вершин с нормалью внутрь: ${wrong} из ${count}`)
}

// Треугольники тоже должны смотреть наружу: геометрическая нормаль совпадает с нормалью вершин.
function assertWindingMatchesNormals(mesh: ReturnType<typeof surfaceNets>) {
  const p = mesh.positions, n = mesh.normals, idx = mesh.indices
  let wrong = 0, total = 0
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2]
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    const len = Math.hypot(nx, ny, nz)
    if (len < 1e-12) continue
    total++
    const sx = n[idx[t] * 3] + n[idx[t + 1] * 3] + n[idx[t + 2] * 3]
    const sy = n[idx[t] * 3 + 1] + n[idx[t + 1] * 3 + 1] + n[idx[t + 2] * 3 + 1]
    const sz = n[idx[t] * 3 + 2] + n[idx[t + 1] * 3 + 2] + n[idx[t + 2] * 3 + 2]
    if ((nx * sx + ny * sy + nz * sz) / len <= 0) wrong++
  }
  assert.ok(total > 0)
  assert.ok(wrong / total < 0.01, `треугольников против нормали: ${wrong} из ${total}`)
}

// 1. Сфера радиуса 5 м: замкнута, нормали наружу, объём близок к 4/3·π·r³.
{
  const r = 5
  const g = makeGrid(44, 0.25, [-5.5, -5.5, -5.5], (x, y, z) => Math.hypot(x, y, z) - r)
  const mesh = surfaceNets(g)
  assert.ok(mesh.indices.length > 1000, 'треугольники созданы')
  assertClosed(mesh.indices)
  assertWindingMatchesNormals(mesh)
  assertNormalsOutward(mesh, g)
  const exact = (4 / 3) * Math.PI * r ** 3
  const vol = meshVolume(mesh)
  assert.ok(Math.abs(vol - exact) / exact < 0.03, `объём ${vol.toFixed(2)} ≈ ${exact.toFixed(2)}`)
}

// 2. Пещера в породе: куб 8 м минус сфера радиуса 2 м в центре. Два замкнутых контура.
{
  const h = 4, r = 2
  const boxSdf = (x: number, y: number, z: number) => Math.max(Math.abs(x) - h, Math.abs(y) - h, Math.abs(z) - h)
  const g = makeGrid(52, 0.25, [-6.5, -6.5, -6.5], (x, y, z) => Math.max(boxSdf(x, y, z), -(Math.hypot(x, y, z) - r)))
  const mesh = surfaceNets(g)
  assertClosed(mesh.indices)
  assertNormalsOutward(mesh, g)
  const exact = (2 * h) ** 3 - (4 / 3) * Math.PI * r ** 3
  const vol = meshVolume(mesh)
  assert.ok(Math.abs(vol - exact) / exact < 0.03, `объём породы ${vol.toFixed(2)} ≈ ${exact.toFixed(2)}`)
}

// 3. Поле без пересечения нуля: вершин и треугольников нет.
{
  const g = makeGrid(8, 1, [0, 0, 0], () => 1)
  const mesh = surfaceNets(g)
  assert.equal(mesh.indices.length, 0)
  assert.equal(mesh.positions.length, 0)
}

// 4. Детерминизм: два прогона дают одинаковый результат (нужно для воркеров и сохранений).
{
  const g = makeGrid(20, 0.5, [-5, -5, -5], (x, y, z) => Math.hypot(x - 0.3, y, z) - 3)
  const a = surfaceNets(g), b = surfaceNets(g)
  assert.deepEqual(a.indices, b.indices)
  assert.deepEqual(a.positions, b.positions)
}

// Грубое измерение скорости, без жёсткого порога: 64³ выборок.
{
  const g = makeGrid(64, 0.25, [-8, -8, -8], (x, y, z) => Math.hypot(x, y, z) - 6)
  const t0 = performance.now()
  const mesh = surfaceNets(g)
  const ms = performance.now() - t0
  console.log(`surface-nets 64³: ${ms.toFixed(1)} мс, ${mesh.indices.length / 3} треугольников`)
}

console.log('surface-nets: ok')
