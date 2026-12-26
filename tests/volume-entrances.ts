// Входы в пещеры: провал и трубка в скале выбираются детерминированно; вход вырезает рельеф;
// шарик, брошенный над провалом, падает в пещеру, а не ложится на рельеф (без выреза — ложится).
import assert from 'node:assert/strict'
import { Physics, RAPIER } from '../src/engine/physics'
import { addVolumeCollider } from '../src/engine/volume/collision'
import { caveRockValues, proceduralCave, type CaveWorld } from '../src/engine/volume/cave-field'
import {
  ENTRANCE_CHUNK_MARGIN,
  entranceInChunk,
  entranceSdf,
  filterEntranceTriangles,
  planEntrance,
  type Entrance,
  type EntranceEnv,
} from '../src/engine/volume/entrances'
import { surfaceNetsChunked, type SdfGrid } from '../src/engine/volume/surface-nets'

const flat = (y: number): EntranceEnv => ({ ground: () => y, blocked: () => false })

async function main() {
  // 1. Провал на ровной земле: глубина 12.5 м, склон проходим (горизонтальный ход ≥ 0.84 глубины).
  const sink = planEntrance({ x: 0, y: 8, z: 0, r: 4 }, flat(20))
  assert.ok(sink, 'провал найден')
  assert.equal(sink!.kind, 'sinkhole')
  const depth = sink!.top[1] - sink!.bottom[1]
  assert.ok(depth >= 6 && depth <= 14, `глубина провала ${depth}`)
  assert.ok((sink!.r0 - sink!.r1) / depth >= 0.84, 'склон провала проходим')
  assert.ok(sink!.r0 <= 16, 'верхний радиус ограничен')
  // Детерминизм: тот же блоб и то же окружение дают тот же вход.
  assert.deepEqual(planEntrance({ x: 0, y: 8, z: 0, r: 4 }, flat(20)), sink)

  // 2. Запрет в центре блокирует вход; запрет на кольце тоже.
  assert.equal(planEntrance({ x: 0, y: 8, z: 0, r: 4 }, { ground: () => 20, blocked: (x, z) => Math.hypot(x, z) < 1 }), null)
  // Запрет на кольце проверки блокирует провал. Трубка в скале может найтись в другом месте, но не в запрете.
  const ringBlock = (x: number, z: number) => Math.hypot(x - 11.07, z - 11.07) < 1.5
  const ringRes = planEntrance({ x: 0, y: 8, z: 0, r: 4 }, { ground: () => 20, blocked: ringBlock })
  assert.notEqual(ringRes?.kind, 'sinkhole', 'провал на запрете не ставится')
  if (ringRes) assert.equal(ringBlock(ringRes.top[0], ringRes.top[2]), false, 'устье трубки не в запрете')

  // 3. Трубка в скале: плато на 120 м (глубже колодца, поэтому не провал), обрыв по +X до уровня земли.
  // Трубка идёт от блоба по горизонтали до дневного света (около x = 10).
  const hill: EntranceEnv = {
    ground: (x) => (x < 0 ? 120 : Math.max(-5, 120 - 12 * x)),
    blocked: () => false,
  }
  const portal = planEntrance({ x: -6, y: 2, z: 0, r: 4 }, hill)
  assert.ok(portal, 'трубка в скале найдена')
  assert.equal(portal!.kind, 'portal')
  assert.ok(portal!.top[0] > 0, 'устье за стеной холма')
  assert.equal(portal!.bottom[0], -6)

  // 4. Капсула: внутри оси отрицательно, далеко положительно; радиус на низу r1.
  const e: Entrance = { kind: 'sinkhole', top: [0, 0, 0], r0: 6, bottom: [0, -8, 0], r1: 2 }
  assert.ok(entranceSdf(e, 0, -4, 0) < 0, 'внутри оси')
  assert.ok(entranceSdf(e, 0, 5, 0) > 0, 'над провалом снаружи')
  assert.ok(Math.abs(entranceSdf(e, 2.5, -8, 0) - 0.5) < 1e-9, 'радиус на низу 2 м')

  // 5. Вход внутри чанка: без отступа к границе.
  const centred: Entrance = { ...e, top: [32, 0, 32], bottom: [32, -8, 32] }
  assert.equal(entranceInChunk(centred, 0, 0, 64), true)
  assert.equal(entranceInChunk({ ...centred, top: [63, 0, 32], bottom: [63, -8, 32] }, 0, 0, 64), false, 'у границы чанка вход не берём')
  assert.equal(entranceInChunk(e, 0, 0, 64), false, 'вход в углу чанка с отступом не помещается')
  assert.ok(ENTRANCE_CHUNK_MARGIN > 0)

  // 6. Вырез рельефа: плоская земля, провал по центру; треугольники внутри удалены, снаружи остаются.
  const N = 41
  const pos: number[] = []
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) pos.push(x - 20, 0, z - 20)
  const idx: number[] = []
  for (let z = 0; z < N - 1; z++)
    for (let x = 0; x < N - 1; x++) {
      const a = z * N + x, b = a + 1, c = a + N, d = c + 1
      idx.push(a, c, b, b, c, d)
    }
  const positions = Float32Array.from(pos)
  const indices = Uint32Array.from(idx)
  const cut = filterEntranceTriangles(positions, indices, [e])
  assert.ok(cut.length < indices.length, 'вырез удалил треугольники')
  assert.ok(cut.length > indices.length * 0.8, 'вырез небольшой, остальной рельеф цел')
  for (let i = 0; i < cut.length; i += 3) {
    const cx = (positions[cut[i] * 3] + positions[cut[i + 1] * 3] + positions[cut[i + 2] * 3]) / 3
    const cz = (positions[cut[i] * 3 + 2] + positions[cut[i + 1] * 3 + 2] + positions[cut[i + 2] * 3 + 2]) / 3
    assert.ok(Math.hypot(cx, cz) >= 5.9, 'оставшиеся треугольники вне входа')
  }
  // Без входов ничего не меняется.
  assert.equal(filterEntranceTriangles(positions, indices, []), indices)

  // 7. Физика: шарик над провалом падает в пещеру (с вырезом) и не ложится на рельеф.
  //    Ищем сид без других блобов в области, чтобы в пещере был только вход.
  let seed = 1
  while ([-1, 0].some((bx) => [-1, 0].some((bz) => proceduralCave(seed, bx, bz)))) seed++
  const world: CaveWorld = { seed, authored: [], entrances: [e] }
  const min: [number, number, number] = [-14, -12, -14]
  const dims: [number, number, number] = [57, 29, 57]
  const cell = 0.5
  const values = caveRockValues(world, min, cell, dims)
  const grid: SdfGrid = { nx: dims[0], ny: dims[1], nz: dims[2], cell, origin: min, values }
  const caveMesh = surfaceNetsChunked(grid, 8)
  assert.ok(caveMesh.indices.length > 0, 'поверхность вокруг входа построена')

  const physics = await Physics.create()
  const terrainIdx = filterEntranceTriangles(positions, indices, [e])
  physics.staticTrimesh(positions, terrainIdx, { kind: 'terrain' })
  addVolumeCollider(physics, caveMesh)
  const ball = physics.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(4.5, 1.5, 0))
  physics.world.createCollider(RAPIER.ColliderDesc.ball(0.3).setFriction(0.5).setRestitution(0), ball)
  for (let i = 0; i < 300; i++) physics.step()
  const y = ball.translation().y
  assert.ok(y < -5, `шарик упал в пещеру: y=${y.toFixed(2)}`)

  console.log(`volume-entrances: ok (провал глубина ${depth.toFixed(1)} м, шарик y=${y.toFixed(2)})`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
