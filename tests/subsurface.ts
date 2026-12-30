import './stubs'
import { spawnMineWorksite } from '../src/engine/subsurface/worksite'
import { despawnChunk } from '../src/engine/interact/despawning'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { MINE, mineEnd, mineSections, mineSectionAt } from '../src/engine/subsurface/layout'
import { mineGeometry } from '../src/engine/subsurface/geometry'
import { heightAt } from '../src/engine/terrain'
import { Physics } from '../src/engine/physics'
import { World } from '../src/engine/world/streaming'
import { X } from '../src/engine/ctx'
import { createPlayer } from '../src/engine/player/body'
import { subsurfaceView, restoreSubsurfaceView } from '../src/engine/subsurface/view'
import { WorldEvents } from '../src/engine/events'
import { useGame } from '../src/game/store'
import type { Atmosphere } from '../src/engine/world/atmosphere'

assert.ok(heightAt(mineEnd.x, mineEnd.z) - mineEnd.y > 250, 'реальный глубокий забой под горой')
assert.ok(MINE.floor - mineEnd.y > 150)
assert.equal(heightAt(0, 0), 0)
for (let i = 1; i < mineSections.length; i++) {
  const a = mineSections[i - 1],
    b = mineSections[i]
  const length = Math.hypot(b.x - a.x, b.z - a.z)
  assert.ok(Math.abs(a.y - b.y) / length < 0.13, 'обратимый уклон не круче 1:8 с округлением хорды')
  assert.ok(length <= 2.02 && length > 0)
  assert.ok(mineSectionAt(b.x, b.y + 1.6, b.z), `объём на ${i}`)
  assert.equal(mineSectionAt(b.x, heightAt(b.x, b.z) + 20, b.z), undefined, 'поверхность не подземелье')
}
for (let level = 0; level < MINE.turns; level++) {
  const s = mineSections[100 + level * 100]
  assert.ok(mineSectionAt(s.x, s.y + 1, s.z))
  assert.equal(mineSectionAt(s.x, s.y - 10, s.z), undefined, 'между этажами сплошная порода')
}
const empty = mineGeometry(0, 0)
assert.deepEqual(empty, [], 'нулевая геометрия у старта')

const phys = await Physics.create(),
  scene = new THREE.Scene(),
  world = new World(scene, phys)
X.phys = phys
X.scene = scene
X.world = world
X.interactables = []
X.props = []
X.actors = []
X.doors = []
X.lifts = []
X.propMods = {}
world.onActivate = (c) => spawnMineWorksite(c.cx, c.cz, c.key)
world.onDeactivate = (c) => despawnChunk(c.key)
const start = mineSections[0]
world.warm(start.x, start.z, 2)
// warm() готовит физику и террейн; подземные меши достраивает стриминг.
for (let i = 0; i < 20000; i++) {
  world.update(start.x, start.z, Infinity)
  if ([...world.chunks.values()].every((c) => c.rendered)) break
}
phys.step()
let triangles = 0,
  caveMeshes = 0
for (const c of world.chunks.values()) {
  for (const d of c.mineGeometry) {
    assert.ok(d.vertices.every(Number.isFinite))
    const rendered = c.group.children.find((o) => o.name === `subsurface:${d.material}`) as THREE.Mesh
    assert.ok(rendered)
    const p = rendered.geometry.getAttribute('position')
    for (let i = 0; i < p.count; i += 31) {
      assert.ok(Math.abs(p.getX(i) + c.cx * 64 - d.vertices[i * 3]) < 0.001)
      assert.ok(Math.abs(p.getY(i) - d.vertices[i * 3 + 1]) < 0.001)
      assert.ok(Math.abs(p.getZ(i) + c.cz * 64 - d.vertices[i * 3 + 2]) < 0.001)
    }
    triangles += d.indices.length / 3
    caveMeshes++
  }
}
// Real Rapier collision, not just checking descriptors.
for (let i = 20; i < mineSections.length; i += 17) {
  const s = mineSections[i]
  world.warm(s.x, s.z, 1)
  phys.step()
  const hit = phys.raycast(new THREE.Vector3(s.x, s.y + 1.2, s.z), new THREE.Vector3(0, -1, 0), 3)
  assert.ok(hit && Math.abs(hit.point.y - s.y) < 0.04, `пол на ${i}: ${hit?.point.y} != ${s.y}`)
  const roof = phys.raycast(new THREE.Vector3(s.x, s.y + 1.2, s.z), new THREE.Vector3(0, 1, 0), s.height + 1)
  assert.ok(roof && roof.point.y > s.y + 4, `настоящий свод на ${i}`)
}
const portalRay = phys.raycast(
  new THREE.Vector3(MINE.x, MINE.floor + 1.7, MINE.z + 0.1),
  new THREE.Vector3(0, 0, -1),
  45,
  undefined,
  (c) => phys.owners.get(c.handle)?.kind === 'terrain',
)
assert.equal(portalRay, null, 'нет невидимой стены поверхностного heightfield во входе')
// A coplanar terrain skin at the threshold must not remain on top of the cave floor.
for (let d = 2; d < 20; d += 2)
  for (const side of [-4, -2, 0, 2, 4]) {
    const origin = new THREE.Vector3(MINE.x + side, MINE.floor - d * 0.03 + 1, MINE.z - d)
    const terrain = phys.raycast(origin, new THREE.Vector3(0, -1, 0), 1.5, undefined, (c) => phys.owners.get(c.handle)?.kind === 'terrain')
    assert.equal(terrain, null, `дублирующая поверхность порога ${d}/${side}`)
    const floor = phys.raycast(origin, new THREE.Vector3(0, -1, 0), 1.5, undefined, (c) => phys.owners.get(c.handle)?.part === 'mine')
    assert.ok(floor && Math.abs(floor.point.y - origin.y + 1) < 0.002, 'нет дыр в собственном полу штольни')
  }
// Six levels should not compete for the same limited point-light pool.
const lampSection = mineSections[690]
const lamps = world.lampsNear(lampSection.x, lampSection.z, 80, lampSection.y + 1)
assert.ok(lamps.length === 2 && lamps.every((l) => l.circuit === 'mine-face' && Math.abs(l.y - lampSection.y - 1) <= 10))
assert.equal(
  world.lampsNear(mineSections[200].x, mineSections[200].z, 80, mineSections[200].y + 1).filter((l) => l.circuit === 'mine-face').length,
  0,
  'обесточенный уклон не получает фиктивных ламп',
)

// Continuous capsule route down AND back. Only initial placement; every later displacement
// is Rapier character-controller movement, including curves and inter-chunk seams.
createPlayer(start.x, start.y + 0.96, start.z)
X.ctrl = phys.world.createCharacterController(0.02)
X.ctrl.setSlideEnabled(true)
X.ctrl.enableAutostep(0.42, 0.2, false)
X.ctrl.enableSnapToGround(0.3)
X.ctrl.setMaxSlopeClimbAngle(Math.PI / 3)
X.ctrl.setMinSlopeSlideAngle(Math.PI / 3)
const P = X.player
let ticks = 0
function walk(route: typeof mineSections) {
  for (const s of route) {
    let steps = 0
    while (Math.hypot(P.pos.x - s.x, P.pos.z - s.z) > 0.12) {
      assert.ok(++steps < 120, `проход заблокирован на ${s.distance}: ${P.pos.toArray()}`)
      if (ticks % 60 === 0) world.warm(P.pos.x, P.pos.z, 1)
      const dx = s.x - P.pos.x,
        dz = s.z - P.pos.z,
        dist = Math.hypot(dx, dz),
        step = Math.min(dist, 5 / 30)
      X.ctrl.computeColliderMovement(P.col, {
        x: (dx / dist) * step,
        y: -0.12,
        z: (dz / dist) * step,
      })
      const m = X.ctrl.computedMovement()
      P.pos.add(new THREE.Vector3(m.x, m.y, m.z))
      P.body.setNextKinematicTranslation(P.pos)
      phys.step()
      ticks++
      assert.ok(Math.abs(P.pos.y - s.y - 0.95) < 0.45, `капсула провалилась на ${s.distance}: ${P.pos.y}`)
    }
  }
}
walk(mineSections.slice(1, -1))
assert.ok(P.pos.distanceTo(new THREE.Vector3(mineSections.at(-2)!.x, mineSections.at(-2)!.y + 0.95, mineSections.at(-2)!.z)) < 0.2)
walk([...mineSections].reverse().slice(2))
assert.ok(Math.abs(P.pos.y - start.y - 0.95) < 0.1)

const a = {
  sun: { intensity: 3 },
  hemi: { intensity: 1 },
  amb: { intensity: 0.5 },
  scene: new THREE.Scene(),
  fog: new THREE.FogExp2(0xaabbcc, 0.004),
  fogCol: new THREE.Color(0xaabbcc),
  dome: { visible: true },
  clouds: { visible: true },
  stars: { visible: true },
} as unknown as Atmosphere
const initial = [a.sun.intensity, a.hemi.intensity, a.amb.intensity, a.scene.environmentIntensity, a.fog.density]
for (let i = 0; i < 100; i++) {
  subsurfaceView(a, new THREE.Vector3(mineEnd.x, mineEnd.y + 1.6, mineEnd.z))
  assert.equal(a.sun.intensity, 0)
  assert.equal(a.dome.visible, false)
  restoreSubsurfaceView(a)
  assert.deepEqual([a.sun.intensity, a.hemi.intensity, a.amb.intensity, a.scene.environmentIntensity, a.fog.density], initial)
  assert.equal(a.dome.visible, true)
}
assert.equal(subsurfaceView(a, new THREE.Vector3(0, 20, 0)), false)
// Surface encounters must not report an ambush on another elevation through the mountain.
P.pos.set(mineEnd.x, mineEnd.y + 0.95, mineEnd.z + 1)
useGame.setState({ screen: 'game', paused: false })
const events = new WorldEvents()
events.near = { kind: 'ambush', name: 'Наземная засада', x: P.pos.x, z: P.pos.z, d: 0 }
const actorsBefore = X.actors?.length ?? 0
events.update()
assert.equal(events.near, null)
assert.equal(X.actors?.length ?? 0, actorsBefore)
const oldCols = phys.world.colliders.len()
world.clearAll()
assert.equal(phys.world.colliders.len(), 1, 'после выгрузки остаётся только игрок')
assert.ok(oldCols > 20)
world.warm(mineEnd.x, mineEnd.z, 1)
phys.step()
assert.ok(phys.raycast(new THREE.Vector3(mineEnd.x, mineEnd.y + 1, mineEnd.z), new THREE.Vector3(0, -1, 0), 2), 'повторная загрузка пола')
world.clearAll()
phys.world.free()
console.log(
  `SUBSURFACE OK: ${mineSections.length} сечений, ${Math.round(mineEnd.distance)} м, ${triangles} треугольников/${caveMeshes} мешей, ${ticks} физических шагов вниз/обратно; свод/портал/свет/выгрузка`,
)
