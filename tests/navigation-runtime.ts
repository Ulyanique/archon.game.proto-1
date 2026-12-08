// Эталон b7aad32: сетка, кэш, A*, восстановление и сглаживание до переноса.
import './stubs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import * as publicNav from '../src/engine/navgrid'
import * as chunks from '../src/engine/navgrid/chunks'
import { MAX_CACHE, NAV_CELL } from '../src/engine/navgrid/config'
import { DIRS, findNavPath, reconstruct, smoothPath } from '../src/engine/navgrid/pathfinding'
import { cellCenter, cellOf, isWalkable, navLineClear, nearestFree, stepOk } from '../src/engine/navgrid/walkability'
import { heightAt } from '../src/engine/terrain'
import type { Spec } from '../src/engine/sites'
const result: Record<string, string> = {}
const record = (name: string, data: unknown) => {
  result[name] = createHash('sha256').update(JSON.stringify(data)).digest('hex')
}
const originalNow = Date.now
let now = 1700000000000
Date.now = () => now
try {
  assert.strictEqual(publicNav.navReset, chunks.navReset)
  assert.strictEqual(publicNav.navStats, chunks.navStats)
  assert.strictEqual(publicNav.findNavPath, findNavPath)
  assert.strictEqual(publicNav.isWalkable, isWalkable)
  record('directions', DIRS)
  const positions = [
    [0, 0],
    [-1, 0],
    [0, -1],
    [-1, -1],
    [1, 1],
    [2, -2],
    [5, 0],
    [6, 0],
    [7, 0],
    [9, 9],
    [-7, 4],
    [15, 15],
    [-20, -20],
    [24, -24],
    [40, 30],
  ]
  for (const [cx, cz] of positions) {
    chunks.navReset()
    const before = chunks.builds
    const a = chunks.build(cx, cz)
    assert.equal(a.blocked.length, 44 * 44)
    assert.strictEqual(chunks.chunkAt(cx, cz), a)
    assert.strictEqual(chunks.cache.get(chunks.chunkKey(cx, cz)), a)
    assert.equal(chunks.builds, before + 1)
    record(`grid:${cx}:${cz}`, { blocked: [...a.blocked], built: a.built, stats: { ...chunks.navStats(), builds: chunks.builds - before } })
  }
  for (const ry of [0, Math.PI / 2, 0.7, -1.1])
    for (const [sx, sz] of [
      [2, 4],
      [-2, -4],
      [0, 0],
    ])
      for (const [bottom, top] of [
        [-1, 0.34],
        [-1, 0.35],
        [1.7, 3],
        [1.71, 3],
        [-1, 4],
      ])
        for (const [dx, dz] of [
          [0, 0],
          [1, 2],
          [-1.34, -2.34],
          [3, -4],
        ]) {
          const x = 5,
            z = 15,
            gy = heightAt(x + dx, z + dz)
          const s: Spec = { id: 'box', k: 'box', x, z, y: gy + (bottom + top) / 2, sx, sy: top - bottom, sz, ry }
          record(`box:${ry}:${sx}:${sz}:${bottom}:${top}:${dx}:${dz}`, chunks.boxBlocks(s, x + dx, z + dz))
        }
  const routes = [
    [-14, 0, 18, 18],
    [-21, -13, -21, -30],
    [0, 50, 0, 20],
    [50, 0, 0, 20],
    [0, 20, 0, 20],
    [0, 20, 0.1, 20.1],
    [600, 600, 660, 640],
    [-600, -600, -660, -640],
    [380, 20, 350, -10],
    [384, 0, 430, 40],
  ]
  for (const [i, [ax, az, bx, bz]] of routes.entries())
    for (const max of [-1, 0, 1, 20, 300, 9000]) {
      chunks.navReset()
      record(`route:${i}:${max}`, { path: findNavPath(ax, az, bx, bz, max), line: navLineClear(ax, az, bx, bz) })
    }
  for (const v of [-128, -64, -NAV_CELL, -0.001, 0, 0.001, NAV_CELL, 64, 128]) record(`cell:${v}`, { cell: cellOf(v), center: cellCenter(cellOf(v)) })

  // Изолированные карты в том же кэше: обход углов, выход из стены, равные f.
  const synthetic = (pattern: string) => {
    chunks.navReset()
    for (let cz = -1; cz <= 1; cz++)
      for (let cx = -1; cx <= 1; cx++) {
        const blocked = new Uint8Array(44 * 44).fill(1)
        for (let j = 0; j < 44; j++)
          for (let i = 0; i < 44; i++) {
            const x = cx * 44 + i,
              z = cz * 44 + j
            let free = Math.abs(x) <= 14 && z >= 0 && z <= 28
            if (pattern === 'wall') free &&= x !== 0 || z === 6 || z === 22
            if (pattern === 'corner') free &&= !((x === 0 && z >= 10 && z <= 22) || (z === 10 && x >= 0 && x <= 8))
            if (pattern === 'closed') free = false
            if (free) blocked[j * 44 + i] = 0
          }
        chunks.cache.set(chunks.chunkKey(cx, cz), { blocked, built: now })
      }
  }
  for (const pattern of ['open', 'wall', 'corner', 'closed']) {
    synthetic(pattern)
    for (const [i, [ax, az, bx, bz]] of [
      [-10, 10, 10, 10],
      [0, 10, 0, 11],
      [0, 10, 0, 10],
      [-4, 4, 8, 24],
    ].entries()) {
      record(`synthetic:${pattern}:${i}`, {
        path: findNavPath(cellCenter(ax), cellCenter(az), cellCenter(bx), cellCenter(bz)),
        nearest: [nearestFree(ax, az), nearestFree(ax, az, 0), nearestFree(ax, az, 1)],
        step: stepOk(cellCenter(ax), cellCenter(az), cellCenter(bx), cellCenter(bz)),
      })
    }
    for (const pts of [
      [],
      [[1, 1]],
      [
        [1, 1],
        [2, 2],
      ],
      [
        [-10, 10],
        [-4, 6],
        [4, 6],
        [10, 10],
      ],
      [
        [-10, 10],
        [-10, 24],
        [10, 24],
        [10, 10],
      ],
    ] as [number, number][][]) {
      const before = JSON.stringify(pts)
      const smoothed = smoothPath(pts)
      assert.equal(JSON.stringify(pts), before)
      if (pts.length <= 2) assert.strictEqual(smoothed, pts)
      record(`smooth:${pattern}:${before}`, smoothed)
    }
    record(
      `reconstruct:${pattern}`,
      reconstruct(
        new Map([
          ['4,10', '3,10'],
          ['3,10', '2,9'],
          ['2,9', '1,9'],
        ]),
        4,
        10,
        7,
        15,
      ),
    )
    record(`reconstruct-empty:${pattern}`, reconstruct(new Map(), 4, 10, 7, 15))
  }
  // Защита от циклической came-цепочки: прежний guard ровно 20000.
  synthetic('open')
  const cycle = reconstruct(new Map([['1,1', '1,1']]), 1, 1, cellCenter(1), cellCenter(1))
  record('reconstruct-cycle', cycle)
  chunks.navReset()
  const cacheIdentity = chunks.cache
  const count = chunks.builds
  for (let i = 0; i < MAX_CACHE; i++) chunks.cache.set('fake:' + i, { blocked: new Uint8Array(44 * 44), built: i % 3 })
  const fresh = chunks.build(100, -100)
  assert.equal(chunks.cache.size, MAX_CACHE)
  assert.ok(!chunks.cache.has('fake:0'), 'При равных timestamps удаляется первая запись')
  assert.ok(chunks.cache.has('fake:3'))
  record(
    'cache-evict-tie',
    [...chunks.cache].map(([key, value]) => [key, value.built]),
  )
  now++
  assert.strictEqual(chunks.chunkAt(100, -100), fresh)
  assert.equal(fresh.built, now - 1, 'Чтение кэша не обновляет время создания')
  assert.equal(chunks.builds, count + 1, 'Попадание в кэш не увеличивает builds')
  const replaced = chunks.build(100, -100)
  assert.notStrictEqual(replaced, fresh)
  assert.strictEqual(chunks.chunkAt(100, -100), replaced)
  record('cache-rebuild', { keys: [...chunks.cache.keys()], built: replaced.built, builds: chunks.builds - count })
  const builds = chunks.builds
  chunks.navReset()
  assert.strictEqual(chunks.cache, cacheIdentity)
  assert.equal(chunks.builds, builds, 'navReset не обнуляет накопительный счётчик builds')
  record('cache-reset', { stats: { chunks: chunks.navStats().chunks, builds: chunks.builds - count } })
  const fixture = new URL('./fixtures/navigation-runtime.json', import.meta.url)
  if (process.env.RECORD_NAVIGATION === '1') writeFileSync(fixture, JSON.stringify(result, null, 2) + '\n')
  assert.deepEqual(result, JSON.parse(readFileSync(fixture, 'utf8')))
  console.log(`NAVIGATION RUNTIME OK: ${Object.keys(result).length} точных контрактов сетки, препятствий, A*, сглаживания и кэша b7aad32`)
} finally {
  Date.now = originalNow
  chunks.navReset()
}
