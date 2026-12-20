// Эталон b56b537: автомат, смешивание поз и реальный Actor.render до переноса.
import './stubs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import * as THREE from 'three'
import { AnimStateMachine, pickClip, type AnimClip, type AnimInput } from '../src/engine/anim'
import { AnimStateMachine as Machine } from '../src/engine/anim/state-machine'
import { Actor } from '../src/engine/actors/actor'
import { X } from '../src/engine/ctx'
import { drone, hound, humanoid, swarmBeast, turret } from '../src/engine/models'
import { NpcRoutine } from '../src/engine/routines'
import { ROUTINE_BOARD, ROUTINE_PAPER } from '../src/engine/actors/actor-resources'
const result: Record<string, string> = {}
const record = (name: string, data: unknown) => {
  result[name] = createHash('sha256').update(JSON.stringify(data)).digest('hex')
}
const input = (extra: Partial<AnimInput> = {}): AnimInput => ({
  speed: 0,
  aimed: false,
  firing: false,
  reloading: false,
  sinceHit: 99,
  dead: false,
  downed: false,
  ...extra,
})
const state = (m: AnimStateMachine) => ({ ...m })
const transform = (o: THREE.Object3D): unknown => ({
  name: o.name,
  type: o.type,
  position: o.position.toArray(),
  rotation: o.rotation.toArray(),
  scale: o.scale.toArray(),
  visible: o.visible,
  children: o.children.map(transform),
})
assert.strictEqual(AnimStateMachine, Machine)
for (const speed of [0, 0.249999, 0.25, 3.199999, 3.2, 4])
  for (const sinceHit of [0, 0.279999, 0.28])
    for (let flags = 0; flags < 32; flags++) {
      const i = input({ speed, sinceHit, aimed: !!(flags & 1), firing: !!(flags & 2), reloading: !!(flags & 4), dead: !!(flags & 8), downed: !!(flags & 16) })
      const before = JSON.stringify(i),
        m = new Machine(),
        steps: unknown[] = []
      for (const dt of [0, 1 / 60, 0.12, 0.5]) steps.push({ clip: m.update(dt, i), state: state(m), pose: m.pose() })
      assert.equal(JSON.stringify(i), before)
      record(`priority:${speed}:${sinceHit}:${flags}`, { pick: pickClip(i), steps })
    }
const clips: AnimClip[] = ['idle', 'walk', 'run', 'aim', 'fire', 'reload', 'hit', 'death']
for (const clip of clips)
  for (const phase of [0, 0.7, Math.PI / 2, Math.PI, 4.8])
    for (const time of [0, 12.75]) {
      const m = new Machine()
      Object.assign(m, { clip, from: 'run', phase, time, blend: 0.37, fireT: 0.08, reloadT: 0.43 })
      const before = state(m),
        a = m.pose(),
        b = m.pose()
      assert.deepEqual(state(m), before)
      assert.notStrictEqual(a, b)
      record(`pose:${clip}:${phase}:${time}`, a)
    }
const sequence = [
  input(),
  input({ speed: 1.4 }),
  input({ speed: 4 }),
  input({ aimed: true }),
  input({ reloading: true }),
  input({ firing: true }),
  input({ sinceHit: 0 }),
  input({ downed: true }),
  input({ dead: true }),
]
for (const dt of [0, 1 / 120, 1 / 60, 0.12, 0.16, 0.5]) {
  const m = new Machine()
  for (const [index, i] of sequence.entries()) {
    const steps = []
    for (let frame = 0; frame < 20; frame++) {
      if (frame === 0 || frame === 7) m.triggerFire()
      steps.push({ clip: m.update(dt, i), state: state(m), pose: m.pose() })
    }
    record(`sequence:${dt}:${index}`, steps)
  }
  m.reset()
  assert.deepEqual(state(m), state(new Machine()))
  record(`reset:${dt}`, state(m))
}
X.player = { pos: new THREE.Vector3(2, 0, 4) } as typeof X.player
X.now = 5
const models = {
  human: () => humanoid({ color: '#78614a', accent: '#99aa88', skin: '#c3a184' }),
  robot: () => humanoid({ color: '#78614a', accent: '#99aa88', skin: '#c3a184', robot: true, heavy: true }),
  hound: () => hound('#78614a', '#99aa88'),
  swarm: () => swarmBeast('#78614a', '#99aa88'),
  drone: () => drone('#78614a', '#99aa88'),
  turret: () => turret('#78614a', '#99aa88'),
}
for (const [model, build] of Object.entries(models))
  for (const mode of [
    'idle',
    'walk',
    'run',
    'aim',
    'fire',
    'reload',
    'hit',
    'dead',
    'downed',
    'carry',
    'inspect',
    'sort',
    'lift',
    'talk',
    'hostile',
    'no-optional-parts',
  ]) {
    const a = new Actor()
    a.model = build()
    a.group = a.model.group
    a.pos.set(1, 0.2, 2)
    a.prev.set(-1, 0.1, 0)
    a.prevYaw = 3.1
    a.yaw = -3.1
    a.speedNow = mode === 'walk' ? 1.4 : mode === 'run' ? 4 : 0
    a.state = mode === 'aim' ? 'engage' : 'idle'
    a.firedNow = mode === 'fire'
    a.reloadT = mode === 'reload' ? 0.8 : 0
    a.lastHurt = mode === 'hit' ? X.now : -99
    a.dead = mode === 'dead'
    a.downed = mode === 'downed' ? 1 : 0
    a.attackAnim = 0.2
    a.dist = 3
    a.hostile = mode === 'hostile'
    a.talking = mode === 'talk'
    if (['carry', 'inspect', 'sort', 'lift', 'talk', 'hostile'].includes(mode)) {
      a.routine = new NpcRoutine({
        id: 'market-supply',
        speed: 1,
        stops: [{ x: 0, z: 0, yaw: 0, seconds: 4, action: mode === 'inspect' ? 'inspect' : mode === 'lift' ? 'lift' : 'sort' }],
      })
      a.routine.phase = 'activity'
      a.routine.elapsed = 2.4
      a.routine.carrying = mode === 'carry'
    }
    if (mode === 'no-optional-parts') {
      a.model.knees = undefined
      a.model.head = undefined
      a.model.gun = undefined
    }
    const steps = []
    for (const [alpha, dt] of [
      [0, 0],
      [0.37, 1 / 60],
      [1, 0.12],
      [1, 0.2],
    ]) {
      a.render(alpha, dt)
      steps.push({
        tree: transform(a.group),
        anim: state(a.anim),
        dist: a.dist,
        fired: a.firedNow,
        attack: a.attackAnim,
        blend: a.runtime.routineBlend,
        arm: a.runtime.routineArm,
      })
    }
    record(`actor:${model}:${mode}`, steps)
    const cargo = a.runtime.cargo,
      board = a.runtime.clipboard
    a.render(1, 0)
    assert.strictEqual(a.runtime.cargo, cargo)
    assert.strictEqual(a.runtime.clipboard, board)
    if (board) {
      assert.strictEqual((board.children[0] as THREE.Mesh).geometry, ROUTINE_BOARD)
      assert.strictEqual((board.children[1] as THREE.Mesh).geometry, ROUTINE_PAPER)
    }
  }
const fixture = new URL('./fixtures/animation-runtime.json', import.meta.url)
if (process.env.RECORD_ANIMATION === '1') writeFileSync(fixture, JSON.stringify(result, null, 2) + '\n')
assert.deepEqual(result, JSON.parse(readFileSync(fixture, 'utf8')))
console.log(`ANIMATION RUNTIME OK: ${Object.keys(result).length} точных контрактов приоритетов, переходов, поз и костей/аксессуаров Actor.render b56b537`)
