// Коллизия объёмной геометрии: шар падает на дно пещеры и на кровлю породы, в том числе на шве между кусками.
import assert from 'node:assert/strict'
import { Physics, RAPIER } from '../src/engine/physics'
import { addVolumeCollider } from '../src/engine/volume/collision'
import { surfaceNetsChunked, type SdfGrid } from '../src/engine/volume/surface-nets'

const CELL = 0.25
const N = 41 // сетка от -5 до 5 м: поверхность породы (±4 м) лежит внутри сетки, не на узлах
const ORIGIN: [number, number, number] = [-5, -5, -5]
const BALL = 0.3

function gridFrom(f: (x: number, y: number, z: number) => number): SdfGrid {
  const values = new Float32Array(N * N * N)
  for (let z = 0; z < N; z++)
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++)
        values[x + N * (y + N * z)] = f(ORIGIN[0] + x * CELL, ORIGIN[1] + y * CELL, ORIGIN[2] + z * CELL)
  return { nx: N, ny: N, nz: N, cell: CELL, origin: ORIGIN, values }
}

const box = (x: number, y: number, z: number) => Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) - 4

async function dropBall(physics: Physics, x: number, y: number, z: number) {
  const body = physics.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z))
  physics.world.createCollider(RAPIER.ColliderDesc.ball(BALL).setFriction(0.5).setRestitution(0), body)
  for (let i = 0; i < 240; i++) physics.step() // 4 с при шаге 1/60
  return body.translation()
}

async function main() {
  const physics = await Physics.create()

  // 1. Сплошная порода с пещерой радиуса 2 м в центре, куски по 8 ячеек.
  const cave = surfaceNetsChunked(gridFrom((x, y, z) => Math.max(box(x, y, z), -(Math.hypot(x, y, z) - 2))), 8)
  addVolumeCollider(physics, cave)
  // Шар падает в пещеру из центра: должен лечь на дно, на высоте 2 - 0.3 = 1.7 м ниже центра.
  const inCave = await dropBall(physics, 0, 0, 0)
  assert.ok(Math.abs(inCave.y - -1.7) < 0.08, `шар на дне пещеры: y=${inCave.y.toFixed(3)}, ожидалось -1.7`)
  assert.ok(inCave.y > -2, 'шар не провалился сквозь дно пещеры')

  // 2. Кровля породы над пещерой: шар сверху ложится на плоскость y = 4 м, над швом кусков (x = 0, x = -2).
  for (const x of [0, -2]) {
    const top = await dropBall(physics, x, 7, 0.3)
    assert.ok(Math.abs(top.y - (4 + BALL)) < 0.08, `шар на кровле породы при x=${x}: y=${top.y.toFixed(3)}`)
  }

  // 3. Пустой мешинг: коллайдера нет, ошибки нет.
  assert.equal(addVolumeCollider(physics, { positions: new Float32Array(0), normals: new Float32Array(0), indices: new Uint32Array(0) }), null)

  // 4. Битые индексы отвергаются.
  assert.throws(() => addVolumeCollider(physics, { positions: new Float32Array(9), normals: new Float32Array(9), indices: new Uint32Array(2) }), /треугольники/)

  console.log(`volume-collision: ok (шар в пещере y=${inCave.y.toFixed(3)})`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
