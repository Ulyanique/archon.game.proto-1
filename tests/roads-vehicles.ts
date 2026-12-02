import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Physics } from '../src/engine/physics'
import { buggyPhysics, type DrivingInput } from '../src/engine/vehicles/buggy/physics'
import { BUGGY } from '../src/engine/vehicles/buggy/config'
import { buggyModel } from '../src/engine/vehicles/buggy/model'
import { planRoad } from '../src/engine/roads/planner'
import { alignment } from '../src/engine/roads/alignment'
import { roadGeometry } from '../src/engine/roads/geometry'
import { roadNetwork, projectRoad } from '../src/engine/roads/network'
import { clipTunnelTerrain } from '../src/engine/roads/terrain-cut'
import { naturalHeightAt } from '../src/engine/terrain/natural'

const flat = (x: number, z: number) => 0
const ridge = (x: number, z: number) => 14 * Math.exp(-(((z - 96) / 20) ** 2))
const valley = (x: number, z: number) => -ridge(x, z)
const corridor = (x: number) => Math.abs(x) > 6
const route = (id: string, height: typeof flat) => planRoad(id, { x: 0, z: 0 }, { x: 0, z: 192 }, { height, blocked: corridor, margin: 64 })
const flatRoad = route('flat', flat),
  bridge = route('bridge', valley),
  tunnel = route('tunnel', ridge)
assert.ok(
  flatRoad.segments.every((s) => s.kind === 'surface'),
  'на плоскости не строим искусственные мосты/туннели',
)
assert.ok(
  bridge.segments.some((s) => s.kind === 'bridge'),
  'мост оправдан глубокой долиной и отсутствием дешёвого объезда',
)
assert.ok(
  tunnel.segments.some((s) => s.kind === 'tunnel'),
  'тоннель оправдан хребтом и отсутствием дешёвого объезда',
)
const detour = planRoad(
  'detour',
  { x: 0, z: 0 },
  { x: 0, z: 192 },
  { height: (x, z) => ridge(x, z) * Math.exp(-((x / 24) ** 2)), margin: 128 },
)
assert.ok(
  detour.segments.some((s) => Math.abs(s.a.x) > 20),
  'при наличии дешёвого объезда дорога огибает хребет',
)
for (const r of [flatRoad, bridge, tunnel, detour, ...roadNetwork()]) {
  for (let i = 0; i < r.segments.length; i++) {
    const s = r.segments[i]
    assert.ok(Math.abs(s.b.y - s.a.y) / s.length <= 0.100001, 'продольный уклон ограничен 10%')
    if (i) {
      const prev = r.segments[i - 1]
      assert.deepEqual(s.a, prev.b, 'нет разрыва в плане или профиле')
      assert.ok(Math.abs(s.chainage - prev.chainage - prev.length) < 1e-8, 'километраж разметки непрерывен')
    }
    assert.ok(s.length > 0 && s.width === 6)
  }
}
assert.equal(alignment({ x: 0, y: 0, z: 0 }, { x: 1, y: 10, z: 0 }, { height: flat }, true), null)
assert.deepEqual(route('flat', flat), flatRoad, 'построение детерминировано')
// Asphalt is single-sided: upward winding is required by the renderer, not just Rapier.
for (const d of roadGeometry(flatRoad.segments, flat)) {
  for (let i = 0; i < d.vertices.length; i += 9) {
    const v = d.vertices
    const ny = (v[i + 5] - v[i + 2]) * (v[i + 6] - v[i]) - (v[i + 3] - v[i]) * (v[i + 8] - v[i + 2])
    assert.ok(ny > 0, 'дорожные ленты видны сверху, нормали не направлены под землю')
  }
}
const diagonal = planRoad('diagonal', { x: 0, z: 0 }, { x: 96, z: -96 }, { height: flat })
const diagonalPaint = roadGeometry(diagonal.segments, flat).find((d) => d.material === 'marking')!
let centerDashTriangles = 0
for (let i = 0; i < diagonalPaint.vertices.length; i += 9) {
  const x = (diagonalPaint.vertices[i] + diagonalPaint.vertices[i + 3] + diagonalPaint.vertices[i + 6]) / 3
  const z = (diagonalPaint.vertices[i + 2] + diagonalPaint.vertices[i + 5] + diagonalPaint.vertices[i + 8]) / 3
  if (Math.abs(x + z) < 0.2) centerDashTriangles++
}
assert.ok(centerDashTriangles > 2, 'диагональная дорога тоже имеет осевые штрихи')
console.log('ok дороги: детерминизм, связность, уклон, дешёвый объезд, обоснованные мост/туннель')

const neutral: DrivingInput = { throttle: 0, steer: 0, brake: false, parking: true }
const drive = { ...neutral, throttle: 1, parking: false }
const p = await Physics.create()
p.staticBox(0, -0.1, 100, 200, 0.1, 400, 0, { kind: 'static' })
const car = buggyPhysics(p, 0, 0.9, 0)
const tick = (n: number, input = neutral) => {
  for (let i = 0; i < n; i++) {
    car.step(1 / 60, input)
    p.step()
  }
}
tick(180)
assert.ok(Math.abs(car.body.mass() - BUGGY.mass) < 0.01)
assert.ok([0, 1, 2, 3].every((i) => car.controller.wheelIsInContact(i)))
assert.ok(
  car.body.translation().y > BUGGY.wheelRadius + BUGGY.restLength - BUGGY.travel &&
    car.body.translation().y < BUGGY.wheelRadius + BUGGY.restLength,
  'подвеска держит шасси над грунтом',
)
const lengths = [0, 1, 2, 3].map((i) => car.controller.wheelSuspensionLength(i)!)
assert.ok(lengths.every((l) => l > BUGGY.restLength - BUGGY.travel && l < BUGGY.restLength))
tick(180, drive)
assert.ok(car.body.translation().z > 15 && car.body.linvel().z > 8, 'тяга колёс разгоняет тело')
const beforeBrake = car.body.translation().z
tick(120, { ...neutral, parking: false, brake: true })
assert.ok(Math.abs(car.body.linvel().z) < 0.3 && car.body.translation().z - beforeBrake < 20, 'рабочий тормоз останавливает')
tick(120, { ...drive, throttle: -1 })
assert.ok(car.body.linvel().z < -1, 'задний ход')
car.dispose()
const steering = buggyPhysics(p, 20, 0.9, 0)
for (let i = 0; i < 180; i++) {
  steering.step(1 / 60, drive)
  p.step()
}
for (let i = 0; i < 90; i++) {
  steering.step(1 / 60, { ...drive, steer: 0.6 })
  p.step()
}
assert.ok(steering.body.translation().x < 18, 'положительный руль — вправо от водителя, смотрящего вдоль +Z')
assert.ok(
  Math.abs(steering.controller.wheelSteering(0)!) > Math.abs(steering.controller.wheelSteering(1)!),
  'Ackermann: при правом руле внутреннее колесо 0 имеет больший модуль угла',
)
steering.dispose()
const flying = buggyPhysics(p, 0, 15, 0)
for (let i = 0; i < 30; i++) {
  flying.step(1 / 60, drive)
  p.step()
}
assert.ok(![0, 1, 2, 3].some((i) => flying.controller.wheelIsInContact(i)))
assert.ok(Math.abs(flying.body.linvel().z) < 0.01, 'в воздухе нет фиктивной тяги')
flying.dispose()
p.staticBox(0, 1, 20, 8, 1, 0.4, 0, { kind: 'static' })
const crash = buggyPhysics(p, 0, 0.9, 0)
for (let i = 0; i < 300; i++) {
  crash.step(1 / 60, drive)
  p.step()
}
assert.ok(crash.body.translation().z < 19, 'CCD: машина не проезжает через стену')
crash.dispose()
p.world.free()
console.log('ok багги/Rapier: масса, подвеска, тяга, тормоз, реверс, Ackermann, воздух, столкновение')

// Drive through real mesh engineering structures, with real ridge/valley terrain collisions.
for (const [name, r, height] of [
  ['bridge', bridge, valley],
  ['tunnel', tunnel, ridge],
] as const) {
  const phys = await Physics.create(),
    n = 112,
    vertices: number[] = [],
    index: number[] = []
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= 12; i++) {
      const x = -12 + i * 2,
        z = -16 + j * 2
      vertices.push(x, height(x, z), z)
    }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < 12; i++) {
      const a = j * 13 + i
      index.push(a, a + 13, a + 1, a + 1, a + 13, a + 14)
    }
  const verts = new Float32Array(vertices),
    idx = clipTunnelTerrain(verts, new Uint32Array(index), (x, y, z, pad = 0) =>
      r.segments.some((s) => {
        const v = projectRoad(s, x, z)
        return s.kind === 'tunnel' && v.distance < s.width / 2 + 1.2 + pad && y < v.y + 5.2 && y > v.y - 1.5
      }),
    )
  if (name === 'tunnel') assert.ok(idx.length < index.length, 'скала действительно вырезана в портале')
  phys.staticTrimesh(verts, idx, { kind: 'terrain' })
  for (const d of roadGeometry(r.segments, height)) if (d.solid) phys.staticTrimesh(d.vertices, d.indices, { kind: 'static' })
  const b = buggyPhysics(phys, 0, 0.9, 0)
  let contacts = 0,
    minY = Infinity
  for (let i = 0; i < 1080; i++) {
    const speed = b.body.linvel().z
    b.step(1 / 60, { ...drive, throttle: speed > 13 ? 0 : 1 })
    phys.step()
    minY = Math.min(minY, b.body.translation().y)
    if ([0, 1, 2, 3].some((w) => b.controller.wheelIsInContact(w))) contacts++
    if (b.body.translation().z > 184) break
  }
  assert.ok(b.body.translation().z > 184, `${name}: машина не прошла (${JSON.stringify(b.body.translation())})`)
  assert.ok(minY > -1 && contacts > 300, `${name}: колёса держатся на настиле, машина не падает в долину/сквозь портал`)
  b.dispose()
  phys.world.free()
}
const model = buggyModel()
let meshes = 0,
  triangles = 0
model.group.traverse((o) => {
  if (o instanceof THREE.Mesh) {
    meshes++
    triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3
  }
})
assert.ok(meshes < 45 && triangles < 40000, `бюджет геометрии: ${meshes} мешей, ${triangles} треугольников`)
model.dispose()
console.log(`ROADS & VEHICLES OK: реальные проезды через мост/туннель; багги ${meshes} мешей / ${triangles} треугольников`)

// Runtime lifecycle: parked suspension/sleep, dormant bodies, occupied save/load, blocked safe exit.
const { X } = await import('../src/engine/ctx')
const { createPlayer } = await import('../src/engine/player/body')
const { useGame } = await import('../src/game/store')
const { resetBuggy, clearBuggy, currentBuggy, stepBuggy, syncBuggy, saveBuggy } = await import('../src/engine/vehicles/buggy')
const { enterBuggy, exitBuggy } = await import('../src/engine/vehicles/buggy/access')
X.scene = new THREE.Scene()
X.phys = await Physics.create()
X.interactables = []
X.phys.staticBox(0, -0.1, 0, 200, 0.1, 200, 0, { kind: 'terrain' })
X.world = {
  physReady: () => true,
  warm: () => {},
  preparePhysics: () => true,
  preparePhysicsPath: () => true,
  cancelPhysicsPreparation: () => {},
  physicsCoverageReady: () => true,
} as unknown as typeof X.world
createPlayer(0, 1, 58)
useGame.setState({
  screen: 'game',
  locked: true,
  paused: false,
  gameOver: false,
  menu: null,
  dialogue: null,
  shop: null,
  terminal: null,
})
resetBuggy()
const runtimeTick = (n: number) => {
  for (let i = 0; i < n; i++) {
    stepBuggy(1 / 60)
    X.phys.step()
    syncBuggy()
  }
}
runtimeTick(420)
let live = currentBuggy()!
assert.ok(
  live.current.y > BUGGY.wheelRadius + BUGGY.restLength - BUGGY.travel && live.current.y < BUGGY.wheelRadius + BUGGY.restLength,
  `припаркованное шасси не проседает на отбойники: ${live.current.y}`,
)
X.player.pos.set(1000, 1, 1000)
runtimeTick(1)
assert.equal(live.physics.body.isEnabled(), false)
X.player.pos.set(6, 1, 65)
runtimeTick(5)
assert.equal(live.physics.body.isEnabled(), true)
enterBuggy(live)
assert.equal(live.occupied, true)
assert.ok(Math.abs(live.physics.body.mass() - BUGGY.mass - BUGGY.driverMass) < 0.01)
assert.equal(X.player.col.isEnabled(), false)
const saved = saveBuggy()!
resetBuggy(saved)
live = currentBuggy()!
assert.equal(live.occupied, true)
assert.ok(live.current.distanceTo(new THREE.Vector3(...saved.pos)) < 0.001)
runtimeTick(120)
const blockers = [-1, 1].map((side) =>
  X.phys.staticBox(live.current.x + side * 1.35, 1, live.current.z - 0.4, 0.7, 1, 2, 0, { kind: 'static' }),
)
X.phys.step()
syncBuggy()
assert.equal(exitBuggy(live), false, 'нельзя высадить капсулу внутрь препятствия')
for (const collider of blockers) X.phys.removeCollider(collider)
assert.equal(exitBuggy(live), true)
assert.equal(X.player.col.isEnabled(), true)
clearBuggy()
assert.equal(X.interactables.filter((i) => i.kind === 'vehicle').length, 0)
X.phys.world.free()
console.log('ok runtime: парковка не проседает, сон/активация, сейв/загрузка и безопасный выход')
