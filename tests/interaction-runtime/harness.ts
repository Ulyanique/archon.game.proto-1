// Эталон 58bfd4a: записан до выделения стадий движения, диалогов, дверей и props.
import '../stubs'
import { createHash } from 'node:crypto'
import * as THREE from 'three'
import { audio } from '../../src/engine/audio'
import { X } from '../../src/engine/ctx'
import { materials } from '../../src/engine/materials'
import { mulberry } from '../../src/engine/noise'
import { Physics } from '../../src/engine/physics'
import { createPlayer } from '../../src/engine/player/body'
import { Input } from '../../src/engine/player/input'
import { Carry } from '../../src/engine/player/movement'
import { bus } from '../../src/game/logic/bus'
import { choiceViews } from '../../src/game/logic/dialogue'
import { G, useGame } from '../../src/game/store'

const result: Record<string, string> = {}
const hash = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex')
const originalRandom = Math.random,
  originalEmit = bus.emit
const originalAudio = { sfx: audio.sfx, footstep: audio.footstep, shot: audio.shot, explosion: audio.explosion }
// Three.js берёт идентификаторы текстур и материалов из Math.random. Создаём библиотеку заранее,
// иначе число вызовов в отпечатке первой двери зависело бы от состава материалов, а не от двери.
materials()
const initial = useGame.getInitialState()
const data = Object.fromEntries(Object.entries(initial).filter(([, v]) => typeof v !== 'function'))
let calls: unknown[] = [],
  randomCalls = 0
let phys = await Physics.create()
const reset = (physics = false) => {
  Math.random = originalRandom
  calls = []
  randomCalls = 0
  useGame.setState(
    {
      ...initial,
      ...structuredClone(data),
      locked: true,
      screen: 'game',
      hp: 100,
      stamina: 100,
      note: (text, kind) => {
        calls.push(['note', text, kind])
      },
    },
    true,
  )
  X.now = 10
  X.noises = []
  X.actors = []
  X.props = []
  X.propMods = {}
  X.interactables = []
  X.doors = []
  X.lifts = []
  X.projectiles = []
  X.fxMeshes = []
  X.fxLights = [{ l: new THREE.PointLight(), t: 0, max: 0, i: 0 }]
  if (physics) {
    phys.world.free()
    phys = new Physics()
    X.phys = phys
    X.scene = new THREE.Scene()
    X.camera = new THREE.PerspectiveCamera(75, 1.6, 0.08, 1000)
    createPlayer(0, 0.95, 0)
    X.player.invuln = 0
    const k = phys.world.createCharacterController(0.02)
    k.setUp({ x: 0, y: 1, z: 0 })
    k.enableAutostep(0.42, 0.2, false)
    k.enableSnapToGround(0.3)
    k.setMaxSlopeClimbAngle(Math.PI * 0.3)
    k.setMinSlopeSlideAngle(Math.PI * 0.38)
    k.setApplyImpulsesToDynamicBodies(true)
    k.setCharacterMass(80)
    k.setSlideEnabled(true)
    X.ctrl = k
  }
  Input.keys.clear()
  Input.mouse.clear()
  Input.dx = Input.dy = Input.wheel = 0
  Object.assign(Input.pad, { mx: 0, mz: 0, lx: 0, ly: 0, fire: false, aim: false, jump: false, sprint: false, crouch: false })
  Carry.ratio = 0
  const r = mulberry(1927)
  Math.random = () => {
    randomCalls++
    return r()
  }
}
const state = () => {
  const s = G()
  return [
    s.character,
    s.flags,
    s.quests,
    s.inventory,
    s.money,
    s.rep,
    s.companion,
    s.economy,
    s.lore,
    s.dialogue,
    s.terminal,
    s.hp,
    s.stamina,
    s.stats,
  ]
}
const record = (key: string, value: unknown) => {
  result[key] = hash([value, state(), calls, randomCalls])
}
const player = () => {
  const p = X.player
  return [
    p.pos.toArray(),
    p.prev.toArray(),
    p.vel.toArray(),
    p.body.translation(),
    p.col.halfHeight(),
    p.yaw,
    p.pitch,
    p.grounded,
    p.crouch,
    p.sprint,
    p.aiming,
    p.breath,
    p.moving,
    p.fireCd,
    p.reload,
    p.invuln,
    p.fallV,
    p.stepDist,
    p.legT,
    p.held?.id,
    X.noises,
    Input.dx,
    Input.dy,
  ]
}
const key = (action: string) => Input.keys.add(G().settings.bindings[action])
const views = () => choiceViews().map((v) => [v.idx, v.label, v.disabled, v.tag, v.req])

export function install() {
  bus.emit = (e, ...args) => {
    calls.push(['bus', e, ...args])
    originalEmit(e, ...args)
  }
  audio.sfx = (...args) => {
    calls.push(['sfx', ...args])
  }
  audio.shot = (...args) => {
    calls.push(['shot', ...args])
  }
  audio.explosion = (...args) => {
    calls.push(['explosion', ...args])
  }
  audio.footstep = (...args) => {
    calls.push(['footstep', ...args])
  }
}

export function cleanup() {
  Math.random = originalRandom
  bus.emit = originalEmit
  Object.assign(audio, originalAudio)
  phys.world.free()
}

export { calls, hash, key, phys, player, record, reset, result, state, views }
