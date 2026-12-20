import assert from 'node:assert/strict'
import * as THREE from 'three'
import { X } from '../../src/engine/ctx'
import { WorldEvents } from '../../src/engine/events'
import { Physics } from '../../src/engine/physics'
import { createPlayer } from '../../src/engine/player/body'
import { chunkObjs } from '../../src/engine/interact/registry'
import { G, useGame, newCharacter } from '../../src/game/store'
import { EVENTS, rollEvent } from '../../src/game/events'
import { originalRandom, randomCalls, record, seed } from './harness'
export async function testEvents() {
  let phys = await Physics.create(),
    calls: unknown[] = []
  const oldNote = G().note,
    off = useGame.subscribe((s, prev) => {
      if (s.flags !== prev.flags) calls.push(['flags', s.flags])
    })
  const reset = () => {
    Math.random = originalRandom
    phys.world.free()
    phys = new Physics()
    X.phys = phys
    X.scene = new THREE.Scene()
    X.actors = []
    X.props = []
    X.propMods = {}
    X.interactables = []
    X.noises = []
    X.fxMeshes = []
    X.fxLights = [{ l: new THREE.PointLight(), t: 0, max: 0, i: 0 }]
    X.now = 10
    chunkObjs.clear()
    createPlayer(0, 1, 0)
    useGame.setState({
      character: newCharacter(),
      screen: 'game',
      paused: false,
      flags: {},
      quests: {},
      notes: [],
      log: [],
      inventory: {},
      rep: { settlers: 0, machines: -10, cult: 0, raiders: 0 },
      companion: { id: 'kira', active: false, present: false, waiting: false, approval: 0 },
      time: 9.5,
      note: (text, kind) => {
        calls.push(['note', text, kind])
      },
    })
    calls = []
    seed()
    return new WorldEvents() as any
  }
  const snapshot = (e: any) => ({
    spawned: [...e.spawned],
    checked: [...e.checked],
    lastPulse: e.lastPulse,
    near: e.near,
    calls,
    rng: randomCalls,
    actors: X.actors.map((a) => ({
      id: a.id,
      name: a.name,
      npc: a.npcId,
      enemy: a.def?.id,
      chunk: a.chunk,
      hp: a.hp,
      pos: a.pos.toArray(),
      tier: a.tier,
      alert: a.alertSpec,
    })),
    props: X.props.map((p) => ({ id: p.id, kind: p.kind, pickup: p.pickup, chunk: p.chunk, position: p.body.translation() })),
    chunks: [...chunkObjs].map(([k, v]) => [k, v.meshes.length, v.cols.length, v.bodies.length]),
    interact: X.interactables.map((i) => ({ id: i.id, chunk: i.chunk })),
    lights: X.fxLights.map((f) => ({
      p: f.l.position.toArray(),
      color: f.l.color.toArray(),
      intensity: f.l.intensity,
      t: f.t,
      max: f.max,
      i: f.i,
    })),
  })
  try {
    for (const def of EVENTS)
      for (const cell of [
        [3, -4],
        [-3, 4],
      ])
        for (const s of [1, 173, 1927]) {
          const e = reset()
          seed(s)
          useGame.setState({ flags: { evt_log: Array.from({ length: 23 }, (_, i) => ({ old: i })) } })
          calls = []
          e.materialize(def.id, ...cell)
          assert.equal(G().flags.evt_log.length, 20)
          record(`event:${def.id}:${cell}:${s}`, snapshot(e))
        }
    for (const def of EVENTS)
      for (const delta of [undefined, 0, def.cooldownH - 0.01, def.cooldownH, def.cooldownH + 0.01]) {
        const e = reset()
        if (delta !== undefined) useGame.setState({ flags: { ['evt_t:' + def.id]: G().time - delta } })
        calls = []
        record(`cooldown:${def.id}:${delta}`, [e.onCooldown(def.id), snapshot(e)])
      }
    for (const screen of ['title', 'game'] as const)
      for (const paused of [false, true]) {
        const e = reset()
        useGame.setState({ screen, paused })
        e.update()
        record(`guard:${screen}:${paused}`, snapshot(e))
      }
    for (const now of [1.2, 1.201, 10])
      for (const distance of [20, 40, 110, 110.01]) {
        const e = reset()
        X.now = now
        e.spawned.set('a', { kind: 'anomaly', x: distance, z: 0 })
        e.spawned.set('far', { kind: 'trader', x: 150, z: 0 })
        e.update()
        record(`near:${now}:${distance}`, snapshot(e))
      }
    {
      const e = reset()
      for (let i = 0; i < 205; i++) e.checked.set('old' + i, i % 2 ? -100 : 9)
      e.update()
      record('checked:prune', snapshot(e))
      X.now = 11
      e.update()
      record('checked:throttle', snapshot(e))
    }
    for (const def of EVENTS) {
      let found = false
      for (let j = -8; j <= 8 && !found; j++)
        for (let i = -8; i <= 8 && !found; i++) {
          const x = i * 128 + 64,
            z = j * 128 + 64
          if (rollEvent(i, j, 9.5, Math.hypot(x, z)) !== def.id) continue
          const e = reset()
          X.player.pos.set(x, 1, z)
          e.update()
          assert.ok([...e.spawned.values()].some((v: any) => v.kind === def.id))
          record('update:roll:' + def.id, snapshot(e))
          e.update()
          record('update:no-repeat:' + def.id, snapshot(e))
          found = true
        }
      assert.ok(found, def.id)
    }
  } finally {
    off()
    phys.world.free()
    useGame.setState({ note: oldNote })
    Math.random = originalRandom
  }
}
