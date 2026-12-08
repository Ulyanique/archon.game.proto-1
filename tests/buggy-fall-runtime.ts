import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Physics } from '../src/engine/physics'
import { heightAt } from '../src/engine/terrain'
import { World } from '../src/engine/world/streaming'
import { physicsChunkBounds } from '../src/engine/world/physics-footprint'
import { VehiclePhysicsContinuity } from '../src/engine/vehicles/physics-continuity'
import { X } from '../src/engine/ctx'
import { createPlayer } from '../src/engine/player/body'
import { useGame } from '../src/game/store'
import { currentBuggy, resetBuggy, stepBuggy, syncBuggy, clearBuggy } from '../src/engine/vehicles/buggy'

// Readiness state has no dependence on Rapier, scene, player or global UI.
{
  const state = new VehiclePhysicsContinuity()
  let ready = false,
    completions = 0
  const world = {
    physicsCoverageReady: () => ready,
    ensurePhysicsCoverage: () => {
      ready = true
      completions++
      return 1
    },
  }
  assert.equal(state.ready(world, 0, 0, 2, 1, 0), false, 'cold creation waits without a synchronous build')
  assert.equal(completions, 0)
  ready = true
  assert.ok(state.ready(world, 0, 0, 2, 1, 0))
  ready = false
  assert.ok(state.ready(world, 0, 0, 2, 1, 0))
  assert.equal(completions, 1)
  state.reset()
  ready = false
  assert.equal(state.ready(world, 0, 0, 2, 1, 0), false, 'dormant return is a new cold boundary')
  assert.equal(completions, 1)
}
assert.deepEqual(physicsChunkBounds(0, 0, 2, -64, 64), { minX: -2, maxX: 0, minZ: -1, maxZ: 1 })

// Emergency collision completion does not also create render meshes; normal update
// later fills in the visual chunk without replacing or duplicating its colliders.
{
  X.scene = new THREE.Scene()
  X.phys = await Physics.create()
  X.world = new World(X.scene, X.phys)
  const completed = X.world.ensurePhysicsCoverage(60, 80, 2)
  assert.ok(completed > 0)
  const chunk = X.world.chunks.get('0,1')!
  assert.ok(chunk.phys && !chunk.rendered)
  assert.equal(chunk.group.children.length, 0)
  const colliderHandles = chunk.cols.map((collider) => collider.handle)
  let visualTurns = 0
  for (; visualTurns < 2000 && !chunk.rendered; visualTurns++) X.world.update(60, 80, 1)
  assert.ok(chunk.rendered && chunk.group.children.length > 0, 'visual promotion completes after bounded physics-first phases')
  assert.equal(chunk.phys, true)
  assert.ok(
    colliderHandles.every((handle) => X.phys.owners.has(handle)),
    'render promotion preserves the original collision owners',
  )
  X.world.clearAll()
  X.phys.world.free()
}
const reports = []
const streamingModes = [
  { name: 'cold-starved', streamed: false, warmRadius: 0 },
  { name: 'cold-streamed', streamed: true, warmRadius: 0 },
  { name: 'prefetched', streamed: true, warmRadius: 1 },
] as const
for (const mode of streamingModes)
  for (const [axis, direction] of [
    ['x', 1],
    ['x', -1],
    ['z', 1],
    ['z', -1],
  ] as const) {
    X.scene = new THREE.Scene()
    X.phys = await Physics.create()
    X.world = new World(X.scene, X.phys)
    X.interactables = []
    createPlayer(60, 100, 80)
    useGame.setState({
      locked: true,
      paused: false,
      gameOver: false,
      menu: null,
      dialogue: null,
      terminal: null,
      shop: null,
      jobsOpen: false,
    })
    resetBuggy()
    const b = currentBuggy()!,
      body = b.physics.body
    b.occupied = true
    b.physics.setDriverPresent(true)
    X.player.col.setEnabled(false)
    const origin = { x: 80, y: 100, z: 80 }
    origin[axis] = direction > 0 ? 60 : 68
    body.setTranslation(origin, true)
    body.setLinvel({ x: axis === 'x' ? 22 * direction : 0, y: -8, z: axis === 'z' ? 22 * direction : 0 }, true)
    syncBuggy()
    X.world.warm(origin.x, origin.z, mode.warmRadius)
    const ensure = X.world.ensurePhysicsCoverage.bind(X.world)
    let completions = 0,
      calls = 0,
      peakMs = 0,
      landed = false,
      maxAirLoss = 0
    X.world.ensurePhysicsCoverage = (...args) => {
      const start = performance.now(),
        count = ensure(...args)
      peakMs = Math.max(peakMs, performance.now() - start)
      completions += count
      calls++
      assert.ok(count <= 4, 'one footprint, never the old 9-chunk warm')
      return count
    }
    // Deliberately starve the incremental streamer. Once flight starts the immediate
    // collision safety net must cover boundaries in either direction without an anchor.
    for (let i = 0; i < 120; i++) {
      if (mode.streamed) X.world.update(X.player.pos.x, X.player.pos.z, 1)
      const before = { ...body.linvel() },
        p0 = { ...body.translation() }
      stepBuggy(1 / 60)
      assert.ok(body.isEnabled() && !b.suspended, `falling body disabled on ${axis}/${direction}, step ${i}`)
      assert.ok(X.world.physicsCoverageReady(p0.x, p0.z, 2, before.x / 60, before.z / 60), 'collision coverage exists BEFORE integration')
      X.phys.step()
      syncBuggy()
      const v = body.linvel()
      assert.ok(![0, 1, 2, 3].some((i) => b.physics.controller.wheelIsInContact(i)))
      assert.ok(v.y < before.y - 0.14 && v.y > before.y - 0.17, 'gravity continuously accelerates the actual runtime fall')
      const loss = Math.abs(before[axis]) - Math.abs(v[axis])
      maxAirLoss = Math.max(maxAirLoss, loss)
      assert.ok(loss >= 0 && loss < 0.06, 'only finite runtime air drag, no sudden horizontal brake')
      assert.ok(body.translation().y < p0.y - 0.1, 'no duplicate frozen frame in a fall')
    }
    if (mode.streamed)
      assert.equal(completions, 0, `${mode.name} ${axis}/${direction} flight must stream the next owner before its boundary; got ${completions}`)
    else assert.ok(completions > 0 && calls > 0, 'starved control must actually encounter a cold chunk boundary')
    const boundaryCompletions = completions
    assert.ok(Math.abs(body.translation()[axis] - origin[axis]) > 40)
    // Force a wholly missing landing region AFTER real flight started. Completing
    // data must preserve physical impact, not simulate through a terrain hole.
    X.world.clearAll()
    for (let i = 0; i < 360 && !landed; i++) {
      stepBuggy(1 / 60)
      assert.ok(body.isEnabled() && !b.suspended)
      X.phys.step()
      syncBuggy()
      landed = [0, 1, 2, 3].some((i) => b.physics.controller.wheelIsInContact(i))
    }
    assert.ok(landed, 'real tyres must meet the generated terrain after the uninterrupted fall')
    const contactVelocityY = body.linvel().y
    let minimumGroundClearance = Infinity
    for (let i = 0; i < 120; i++) {
      stepBuggy(1 / 60)
      assert.ok(body.isEnabled() && !b.suspended)
      X.phys.step()
      syncBuggy()
      const p = body.translation()
      minimumGroundClearance = Math.min(minimumGroundClearance, p.y - heightAt(p.x, p.z))
    }
    assert.ok(minimumGroundClearance > -1.5, 'CCD/chassis contacts prevent tunnelling after the first high-speed tyre contact')
    assert.ok(body.linvel().y > -5, 'the actual collision must arrest the severe drop, not fall through terrain')
    assert.ok(completions < 12, 'bounded data, not unbounded synchronous world preparation')
    reports.push({
      mode: mode.name,
      prefetched: mode.warmRadius > 0,
      boundaryCompletions,
      axis,
      direction,
      completions,
      calls,
      peakMs,
      maxAirLoss,
      contactVelocityY,
      minimumGroundClearance,
      afterImpactVelocityY: body.linvel().y,
      landingY: body.translation().y,
    })
    clearBuggy()
    X.world.clearAll()
    assert.equal(X.phys.owners.size, 1, 'only the independent player collider remains')
    X.phys.world.free()
  }
console.log(
  'BUGGY RUNTIME FALL OK: 4 directions × starved/cold-streamed/prefetched, cold boundaries, continuous gravity/velocity, real terrain landing, bounded emergency coverage',
  JSON.stringify(reports),
)
