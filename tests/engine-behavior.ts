// Эталон исполнения c1881ca, записан ДО выделения стадий боя/ИИ/устройств.
import './stubs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import * as THREE from 'three'
import { ENEMIES, WEAPONS, FISTS } from '../src/game/data'
import { bus } from '../src/game/logic'
import { G, newCharacter, useGame } from '../src/game/store'
import { Actor } from '../src/engine/actors'
import { ActorUpdateEnemy } from '../src/engine/actors/actor-methods/update-enemy'
import { audio } from '../src/engine/audio'
import { X, type PlayerState } from '../src/engine/ctx'
import { spawnSpec, despawnChunk } from '../src/engine/interact/spawning'
import { terminals } from '../src/engine/interact/registry'
import { spawnDevice } from '../src/engine/interact/devices'
import { chunkObjs, objs } from '../src/engine/interact/registry'
import { Physics } from '../src/engine/physics'
import { createPlayer } from '../src/engine/player/body'
import { tryFire } from '../src/engine/player/weapons/firing'
import { ensureVM, initViewModel } from '../src/engine/player/weapons/view-model'

const result: Record<string, string> = {},
  originalRandom = Math.random,
  originalTimeout = globalThis.setTimeout
const originalAudio = { shot: audio.shot, sfx: audio.sfx, impact: audio.impact }
let calls: unknown[] = [],
  randomCalls = 0,
  timers: number[] = []
const serial = (v: unknown): unknown => (v instanceof THREE.Vector3 ? v.toArray() : Array.isArray(v) ? v.map(serial) : v)
const record = (name: string, value: unknown) => {
  result[name] = createHash('sha256')
    .update(JSON.stringify(serial([value, calls, randomCalls, timers])))
    .digest('hex')
}
const seed = (value = 173) => {
  randomCalls = 0
  Math.random = () => {
    randomCalls++
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0
    return value / 4294967296
  }
}
let phys = await Physics.create()
const off = ['shot', 'hitmarker', 'hurt', 'sfx', 'equip', 'death'].map((event) =>
  bus.on(event, (...args: unknown[]) => calls.push([event, ...args.map(serial)])),
)
const reset = (skill = 60) => {
  Math.random = originalRandom
  calls = []
  timers = []
  phys.world.free()
  phys = new Physics()
  X.doors = []
  X.lifts = []
  terminals.length = 0
  X.phys = phys
  X.scene = new THREE.Scene()
  X.camera = new THREE.PerspectiveCamera(75, 1, 0.08, 1000)
  X.camera.position.set(0, 1.7, 0)
  X.now = 10
  X.noises = []
  X.actors = []
  X.props = []
  X.interactables = []
  X.projectiles = []
  X.propMods = {}
  X.fxLights = [{ l: new THREE.PointLight(), t: 0, max: 0, i: 0 }]
  chunkObjs.clear()
  createPlayer(0, 1, 0)
  X.player.invuln = 0
  const character = newCharacter()
  character.invested = {
    science: skill,
    electronics: skill,
    smallArms: skill,
    heavy: skill,
    energy: skill,
    melee: skill,
    repair: skill,
  } as typeof character.invested
  useGame.setState({
    character,
    screen: 'game',
    inventory: { a_9mm: 24, a_762: 24, c_scrap: 8 },
    money: 100,
    hp: 90,
    rad: 40,
    bleeding: true,
    infection: true,
    gameOver: false,
    ap: 40,
    tactical: false,
    flags: {},
    quests: {},
    rep: { settlers: 0, machines: -10, cult: 0, raiders: 0 },
    equipped: { weapon: 'w_pistol', armor: null },
    mags: {},
    cond: {},
    notes: [],
    log: [],
    time: 9.5,
    dialogue: null,
    jobsOpen: false,
    companion: { id: 'kira', active: false, present: false, waiting: false, approval: 0 },
    note: (text, kind) => {
      calls.push(['note', text, kind])
    },
  })
}
const gameSnapshot = () => {
  const s = G()
  return {
    flags: s.flags,
    quests: s.quests,
    rep: s.rep,
    inventory: s.inventory,
    hp: s.hp,
    rad: s.rad,
    bleeding: s.bleeding,
    infection: s.infection,
    money: s.money,
    ap: s.ap,
    mags: s.mags,
    cond: s.cond,
    character: s.character,
    dialogue: s.dialogue,
    jobsOpen: s.jobsOpen,
  }
}
try {
  globalThis.setTimeout = ((_fn: unknown, ms?: number) => {
    timers.push(ms ?? 0)
    return 0
  }) as unknown as typeof setTimeout
  audio.shot = (...args) => {
    calls.push(['audio.shot', ...args.map(serial)])
  }
  audio.sfx = (...args) => {
    calls.push(['audio.sfx', ...args])
  }
  audio.impact = (...args) => {
    calls.push(['audio.impact', ...args.map(serial)])
  }
  for (const weapon of [...Object.values(WEAPONS), FISTS])
    for (const variant of ['normal', 'aim-moving', 'tactical'] as const) {
      reset()
      useGame.setState({
        equipped: { weapon: weapon.id, armor: null },
        mags: { [weapon.id]: 3 },
        cond: { [weapon.id]: 50 },
        tactical: variant === 'tactical',
      })
      initViewModel()
      ensureVM()
      X.player.swap = 0
      X.player.grounded = true
      X.player.aiming = variant === 'aim-moving'
      X.player.moving = variant === 'aim-moving'
      X.player.sprint = variant === 'aim-moving'
      seed()
      tryFire()
      if (weapon.type !== 'throw' && weapon.type !== 'melee') assert.equal(X.projectiles.length, weapon.pellets)
      record(`fire:${weapon.id}:${variant}`, [
        gameSnapshot(),
        X.player.pitch,
        X.player.yaw,
        X.player.fireCd,
        X.player.recoil,
        X.player.swing,
        X.projectiles.map((p) => [p.pos, p.vel, p.dmg, p.weapon, p.aimedPart, p.kind]),
        X.noises.map((n) => [n.pos, n.radius, n.t]),
        X.fxLights.map((f) => [f.l.position, f.l.intensity, f.t]),
      ])
    }
  for (const gate of ['dead', 'held', 'cooldown', 'reload', 'swap', 'ap', 'empty', 'jam', 'condition', 'last-round']) {
    reset()
    initViewModel()
    ensureVM()
    X.player.swap = 0
    if (gate === 'dead') X.player.dead = true
    if (gate === 'held') X.player.held = {} as NonNullable<PlayerState['held']>
    if (gate === 'cooldown') X.player.fireCd = 1
    if (gate === 'reload') X.player.reload = 1
    if (gate === 'swap') X.player.swap = 1
    if (gate === 'ap') useGame.setState({ tactical: true, ap: 0 })
    if (gate === 'empty') useGame.setState({ mags: { w_pistol: 0 } })
    if (gate === 'jam') X.player.jam = true
    if (gate === 'condition') useGame.setState({ cond: { w_pistol: 0 } })
    if (gate === 'last-round') useGame.setState({ mags: { w_pistol: 1 } })
    seed(gate === 'condition' ? 10000 : 1)
    tryFire()
    if (gate === 'condition') assert.equal(X.player.jam, true, 'Изношенное оружие действительно заклинило')
    record(`gate:${gate}`, [gameSnapshot(), X.player.jam, X.player.fireCd, X.player.reload, X.projectiles.length])
  }
  for (const dev of ['generator', 'jobs', 'vending', 'medstation', 'intercom', 'breaker_ext', 'breaker_main', 'router', 'unknown']) {
    for (const skill of [0, 25, 90]) {
      reset(skill)
      spawnDevice({ id: 'test-device', k: 'device', x: 2, y: 0, z: 3, ry: 0.2, dev }, 'test', objs('test'))
      seed()
      const target = X.interactables[0],
        prompts: (string | null)[] = []
      for (const t of [10, 12, 20, 21, 22, 23]) {
        X.now = t
        if (target) {
          prompts.push(target.prompt())
          target.act()
        }
      }
      record(`device:${dev}:${skill}`, [
        gameSnapshot(),
        prompts,
        X.interactables.map((i) => [i.id, i.kind, i.radius, i.pos()]),
        objs('test').meshes.length,
        objs('test').cols.length,
      ])
    }
  }
  for (const variant of ['poor', 'friendly', 'early-confirm', 'independent-confirm']) {
    reset()
    const dev = variant.includes('confirm') ? 'breaker_main' : 'medstation'
    if (variant === 'poor') useGame.setState({ money: 0 })
    if (variant === 'friendly') useGame.setState({ rep: { ...G().rep, settlers: 30 } })
    spawnDevice({ id: 'a', k: 'device', x: 2, y: 0, z: 3, ry: 0, dev }, 'test', objs('test'))
    if (variant === 'independent-confirm') spawnDevice({ id: 'b', k: 'device', x: 5, y: 0, z: 3, ry: 0, dev }, 'test', objs('test'))
    X.now = variant === 'early-confirm' ? 0 : 10
    seed()
    for (const i of X.interactables) {
      calls.push(['prompt', i.prompt()])
      i.act()
    }
    record(`device-special:${variant}`, gameSnapshot())
  }
  for (const def of Object.values(ENEMIES))
    for (const state of ['idle', 'patrol', 'investigate', 'retreat', 'engage'])
      for (const variant of ['hunt', 'calm', 'wander', 'stunned', 'disabled', 'nonhostile', 'close', 'cover', 'wounded', 'lost', 'flank']) {
        reset()
        const a = new Actor()
        Object.assign(a, {
          def,
          state,
          pos: new THREE.Vector3(10, 0, 12),
          home: new THREE.Vector3(10, 0, 12),
          hp: def.hp,
          maxHp: def.hp,
          stateT: 7,
          dist: 20,
          hasLos: state === 'engage' || state === 'retreat',
          seenT: 8,
          fireCd: 0,
          lastKnown: new THREE.Vector3(0, 1, 0),
          model: {},
          patrol:
            state === 'patrol'
              ? [
                  [12, 13],
                  [15, 10],
                ]
              : undefined,
        })
        if (variant === 'calm' || variant === 'wander') a.seenT = -99
        if (variant === 'wander') a.wander = true
        if (variant === 'stunned') a.stun = 1
        if (variant === 'disabled') Object.defineProperty(a, 'disabled', { value: true })
        if (variant === 'close') a.dist = 1
        if (variant === 'cover') {
          a.coverPos = new THREE.Vector3(5, 0, 8)
          a.coverT = 4
        }
        if (variant === 'wounded') a.hp = 1
        if (variant === 'lost') {
          a.hasLos = false
          a.seenT = -99
          a.dist = 80
        }
        if (variant === 'flank') {
          a.hasLos = false
          a.dist = 80
        }
        a.model.eye = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial())
        a.hostileNow = () => variant !== 'nonhostile'
        a.perceive = (dt) => {
          calls.push(['perceive', dt])
        }
        a.move = (...args) => {
          calls.push(['move', ...args])
        }
        a.walkTo = (...args) => {
          calls.push(['walkTo', ...args])
          return true
        }
        a.turnTo = (...args) => {
          calls.push(['turnTo', ...args])
        }
        a.faceTarget = (...args) => {
          calls.push(['faceTarget', ...args.map(serial)])
        }
        a.pivotSpin = (...args) => {
          calls.push(['pivotSpin', ...args])
        }
        a.pivotAim = (...args) => {
          calls.push(['pivotAim', ...args.map(serial)])
        }
        a.alertNearby = () => {
          calls.push(['alertNearby'])
        }
        a.shoot = (...args) => {
          calls.push(['shoot', ...args.map(serial)])
        }
        a.alliesNear = () => (variant === 'flank' ? 2 : 0)
        a.targetPoint = () => X.player.pos.clone().add(new THREE.Vector3(0, 0.6, 0))
        seed()
        ActorUpdateEnemy.call(a, 0.1)
        record(`enemy:${def.id}:${state}:${variant}`, [
          gameSnapshot(),
          a.state,
          a.stateT,
          a.lastKnown,
          a.lastKnownT,
          a.patrolIdx,
          a.fireCd,
          a.strafeT,
          a.strafe,
          a.yaw,
          a.attackAnim,
          a.idleT,
          a.wanderT,
          a.lastWander,
          a.coverPos,
          a.coverT,
          (a.model.eye.material as THREE.MeshStandardMaterial).emissiveIntensity,
        ])
        if (state === 'engage' && variant === 'close' && def.weapon.melee) {
          assert.ok(a.meleeWindup > 0, `${def.id}: close attack starts a visible tell`)
          assert.equal(G().hp, 90, `${def.id}: close attack does not damage during its tell`)
          record(`enemy-melee-tell:${def.id}`, [a.meleeWindup, G().hp])
        }
      }
  // Реальные mesh/collider/interaction и повторная выгрузка: ресурсы другого чанка живут.
  for (const kind of ['terminal', 'device', 'prop', 'pickup']) {
    reset()
    seed()
    const spec = {
      id: 'lifecycle',
      k: kind,
      x: 4,
      y: 0,
      z: 7,
      ry: 0.7,
      term: 'test-term',
      dev: 'generator',
      type: 'crate',
      item: 'a_9mm',
      n: 3,
    } as Parameters<typeof spawnSpec>[0]
    spawnSpec({ ...spec, id: 'other' }, 'other')
    spawnSpec(spec, 'test')
    const initial = [
      X.scene.children.map((o) => [o.type, o.position.toArray(), o.rotation.toArray()]),
      X.props.map((p) => [p.id, p.home]),
      X.interactables.map((i) => [i.id, i.kind, i.radius, i.pos().toArray(), i.prompt()]),
      terminals.map((t) => t.key),
      [...chunkObjs].map(([key, value]) => [key, value.meshes.length, value.cols.map((c) => [c.translation(), c.halfExtents()])]),
    ]
    X.interactables.find((i) => i.kind === 'terminal')?.act()
    const prop = X.props.find((p) => p.chunk === 'test')
    prop?.body.setTranslation({ x: 6, y: 1, z: 8 }, true)
    despawnChunk('test')
    despawnChunk('test')
    assert.ok(X.interactables.every((i) => i.chunk !== 'test'))
    assert.ok(!chunkObjs.has('test'))
    record(`chunk:${kind}`, [
      initial,
      G().terminal,
      X.scene.children.length,
      X.props.map((p) => p.id),
      X.propMods,
      X.interactables.map((i) => [i.id, i.chunk]),
      terminals.map((t) => t.key),
      [...chunkObjs.keys()],
      phys.owners.size,
    ])
  }
  const fixture = new URL('./fixtures/engine-behavior.json', import.meta.url)
  assert.ok(Object.keys(result).length > 100)
  if (process.env.RECORD_ENGINE_BEHAVIOR === '1') writeFileSync(fixture, JSON.stringify(result, null, 2) + '\n')
  else
    assert.deepEqual(
      result,
      JSON.parse(readFileSync(fixture, 'utf8')),
      'Изменены порядок команд/RNG, побочные эффекты или переходы состояния',
    )
  console.log(`ENGINE BEHAVIOR OK: ${Object.keys(result).length} точных трасс c1881ca до/после`)
} finally {
  Math.random = originalRandom
  globalThis.setTimeout = originalTimeout
  Object.assign(audio, originalAudio)
  off.forEach((unsubscribe) => unsubscribe())
  phys.world.free()
}
