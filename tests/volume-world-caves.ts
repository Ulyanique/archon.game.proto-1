// Подключение пещер к миру за флагом: выбор чанков, воркер, меш в локальных координатах, коллайдер в мировых,
// удаление при выгрузке физики, отмена до готовности, повторная активация без перерасчёта, ошибка воркера.
import assert from 'node:assert/strict'
import type * as THREE from 'three'
import { CAVE_BLOCK, caveRockValues, type CaveWorld } from '../src/engine/volume/cave-field'
import { surfaceNetsChunked } from '../src/engine/volume/surface-nets'
import {
  CAVE_CELL,
  CAVE_DIMS,
  CAVE_FIELD_Y0,
  CaveLayer,
  type CaveHost,
  chunkMayHaveCave,
  volumeCavesEnabled,
} from '../src/engine/volume/world-caves'
import { VolumeMeshWorkerClient, type MeshWorkerLike } from '../src/engine/volume/mesh-worker-client'
import { createMeshWorkerCore, type MeshRequest, type MeshReply } from '../src/engine/volume/mesh-worker-core'
import { CHUNK } from '../src/engine/terrain/config'

const WORLD: CaveWorld = { seed: 7, authored: [] }

/** Воркер в памяти: задания идут через настоящее ядро протокола, ответы приходят асинхронно. */
function inlineWorker(reply: (r: MeshReply) => MeshReply | null = (r) => r): MeshWorkerLike {
  const worker: MeshWorkerLike = {
    onmessage: null,
    onerror: null,
    postMessage(message: unknown) {
      setTimeout(() => core.handle(structuredClone(message) as MeshRequest), 0)
    },
    terminate() {},
  }
  const core = createMeshWorkerCore((r) => {
    const out = reply(structuredClone(r) as MeshReply)
    if (out) setTimeout(() => worker.onmessage?.({ data: out }), 0)
  })
  return worker
}

function fakePhysics() {
  const created: { positions: Float32Array; handle: number }[] = []
  const removed: number[] = []
  return {
    created,
    removed,
    staticTrimesh(positions: Float32Array, _indices: Uint32Array) {
      const handle = created.length + 1
      created.push({ positions: positions.slice(), handle })
      return { handle }
    },
    removeCollider(c: { handle: number }) {
      removed.push(c.handle)
    },
  }
}

function fakeHost(cx: number, cz: number, key = `${cx},${cz}`) {
  const geos: unknown[] = []
  const added: unknown[] = []
  const host = {
    key,
    cx,
    cz,
    group: { add: (o: unknown) => added.push(o) } as unknown as THREE.Group,
    cols: [] as any[],
    geos: geos as THREE.BufferGeometry[],
  } satisfies CaveHost
  return { host, added, geos }
}

function layerFor(client: VolumeMeshWorkerClient, physics: ReturnType<typeof fakePhysics>, errors: string[] = []) {
  const geometries: { positions: Float32Array; normals: Float32Array; indices: Uint32Array }[] = []
  const layer = new CaveLayer(client, WORLD, physics as any, {
    material: () => ({}) as THREE.Material,
    makeMesh: (geometry) => ({ geometry }) as unknown as THREE.Object3D,
    makeGeometry: (positions, normals, indices) => {
      geometries.push({ positions, normals, indices })
      return { dispose() {} } as unknown as THREE.BufferGeometry
    },
    onError: (m) => errors.push(m),
  })
  return { layer, geometries }
}

async function until(cond: () => boolean, label: string, ms = 20000) {
  const started = Date.now()
  while (!cond()) {
    if (Date.now() - started > ms) throw new Error(`таймаут: ${label}`)
    await new Promise((r) => setTimeout(r, 5))
  }
}

async function main() {
  // 1. Флаг: параметр адреса или запись в хранилище, по умолчанию выключено.
  assert.equal(volumeCavesEnabled('?volumeCaves=1', null), true)
  assert.equal(volumeCavesEnabled('', '1'), true)
  assert.equal(volumeCavesEnabled('?volumeCaves=0', null), false)
  assert.equal(volumeCavesEnabled('', null), false)
  assert.equal(volumeCavesEnabled('?other=1', '0'), false)

  // 2. Выбор чанков: есть и пустые, и с пещерами; чанк с пещерой содержит блок пещеры.
  const cave: [number, number][] = []
  const empty: [number, number][] = []
  for (let cx = -6; cx <= 6; cx++)
    for (let cz = -6; cz <= 6; cz++) (chunkMayHaveCave(WORLD, cx, cz) ? cave : empty).push([cx, cz])
  assert.ok(cave.length > 0, 'есть чанки с пещерами')
  assert.ok(empty.length > 0, 'есть пустые чанки')
  assert.ok(cave.length < (cave.length + empty.length) * 0.9, 'пещеры не во всех чанках')
  assert.equal(CHUNK, 64)
  assert.ok(CAVE_BLOCK >= CHUNK, 'блок пещеры не меньше чанка')
  // Поле покрывает полосу глубин с запасом; шаг 1 м.
  assert.equal(CAVE_DIMS[0], CHUNK / CAVE_CELL + 1)
  assert.ok(CAVE_FIELD_Y0 < -60)

  // 3. Пустой чанк: без задания и без коллайдера.
  const emptyPhys = fakePhysics()
  const emptyClient = new VolumeMeshWorkerClient(() => inlineWorker())
  const emptyLayer = layerFor(emptyClient, emptyPhys).layer
  const [ex, ez] = empty[0]
  const eh = fakeHost(ex, ez)
  emptyLayer.activate(eh.host)
  assert.equal(emptyClient.pending(), 0, 'пустой чанк не ставит задание')
  assert.equal(eh.host.cols.length, 0)
  assert.equal(emptyLayer.stats().surfaces, 1, 'пустой результат запомнен сразу')
  emptyClient.dispose()

  // 4. Чанк с пещерой: поверхность попадает в физику и в группу, координаты локальные/мировые.
  const phys = fakePhysics()
  const client = new VolumeMeshWorkerClient(() => inlineWorker())
  const { layer, geometries } = layerFor(client, phys)
  let found: { cx: number; cz: number } | null = null
  // Ищем чанк, где поверхность непустая: блок может целиком лежать в зоне штольни.
  for (const [cx, cz] of cave) {
    const min: [number, number, number] = [cx * CHUNK, CAVE_FIELD_Y0, cz * CHUNK]
    const values = caveRockValues(WORLD, min, CAVE_CELL, CAVE_DIMS)
    const probe = surfaceNetsChunked({ nx: CAVE_DIMS[0], ny: CAVE_DIMS[1], nz: CAVE_DIMS[2], cell: CAVE_CELL, origin: min, values }, 8)
    if (probe.indices.length > 0) {
      found = { cx, cz }
      break
    }
  }
  assert.ok(found, 'есть чанк с непустой пещерой')
  const h = fakeHost(found.cx, found.cz)
  layer.activate(h.host)
  assert.equal(client.pending(), 1, 'задание поставлено')
  await until(() => {
    layer.update()
    return layer.stats().surfaces === 1
  }, 'поверхность готова')
  assert.equal(client.pending(), 0)
  assert.equal(h.host.cols.length, 1, 'коллайдер добавлен в список чанка')
  assert.equal(phys.created.length, 1, 'коллайдер создан в физике')
  assert.equal(h.added.length, 1, 'меш добавлен в группу')
  assert.equal(h.geos.length, 1, 'геометрия записана для освобождения')
  // Коллайдер в мировых координатах: x и z внутри чанка с запасом в одну ячейку.
  const world = phys.created[0].positions
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
  for (let i = 0; i < world.length; i += 3) {
    minX = Math.min(minX, world[i]); maxX = Math.max(maxX, world[i])
    minZ = Math.min(minZ, world[i + 2]); maxZ = Math.max(maxZ, world[i + 2])
  }
  assert.ok(minX >= found.cx * CHUNK - 1 && maxX <= found.cx * CHUNK + CHUNK + 1, `коллайдер в мировых X: ${minX}..${maxX}`)
  assert.ok(minZ >= found.cz * CHUNK - 1 && maxZ <= found.cz * CHUNK + CHUNK + 1, 'коллайдер в мировых Z')
  // Меш в группе: локальные координаты 0..CHUNK.
  const local = geometries[0].positions
  let lx = Infinity, Lx = -Infinity
  for (let i = 0; i < local.length; i += 3) {
    lx = Math.min(lx, local[i]); Lx = Math.max(Lx, local[i])
  }
  assert.ok(lx >= -1 && Lx <= CHUNK + 1, `меш в локальных X: ${lx}..${Lx}`)

  // 5. Выгрузка физики: коллайдер удалён из физики и из списка.
  layer.deactivate(h.host.key)
  assert.deepEqual(phys.removed, [1], 'коллайдер удалён из физики')
  assert.equal(h.host.cols.length, 0, 'список чанка очищен')
  assert.equal(h.added.length, 1, 'меш остаётся до выгрузки группы')

  // 6. Повторная активация той же физики: без нового задания, коллайдер снова добавлен, меш не дублируется.
  layer.activate(h.host)
  assert.equal(client.pending(), 0, 'повтор без перерасчёта')
  assert.equal(h.host.cols.length, 1, 'коллайдер восстановлен')
  assert.equal(phys.created.length, 2, 'коллайдер пересоздан в физике')
  assert.equal(h.added.length, 1, 'меш не дублируется')
  layer.deactivate(h.host.key)

  // 7. Отмена до готовности: задание снято, поверхность не появляется.
  const cancelHost = fakeHost(found.cx, found.cz, 'cancel-' + found.cx)
  layer.activate(cancelHost.host)
  layer.deactivate(cancelHost.host.key)
  assert.equal(client.pending(), 0, 'задание снято сразу, воркер не считает впустую')
  await new Promise((r) => setTimeout(r, 400))
  layer.update()
  assert.equal(cancelHost.host.cols.length, 0, 'отменённый чанк без коллайдера')
  assert.equal(cancelHost.added.length, 0, 'отменённый чанк без меша')
  assert.equal(phys.created.length, 2, 'после отмены новых коллайдеров нет: только пересоздание на шаге 6')
  client.dispose()

  // 8. Ошибка воркера: запись снимается, ошибка сообщена один раз, без зацикливания.
  const failPhys = fakePhysics()
  const failClient = new VolumeMeshWorkerClient(() =>
    inlineWorker((r) => (r.type === 'chunk' ? { type: 'error', jobId: r.jobId, message: 'тестовая ошибка' } : r)),
  )
  const failErrors: string[] = []
  const failLayer = layerFor(failClient, failPhys, failErrors).layer
  const fh = fakeHost(found.cx, found.cz, 'fail-' + found.cx)
  failLayer.activate(fh.host)
  await until(() => {
    failLayer.update()
    return failLayer.stats().failed === 1
  }, 'ошибка получена')
  failLayer.update()
  assert.equal(failLayer.stats().failed, 1, 'ошибка учтена один раз')
  assert.equal(failLayer.stats().entries, 0, 'запись снята')
  assert.equal(fh.host.cols.length, 0)
  assert.equal(failErrors.length, 1)
  assert.match(failErrors[0], /тестовая ошибка/)
  failClient.dispose()

  console.log(`volume-world-caves: ok (чанков с пещерами ${cave.length}, пустых ${empty.length})`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
