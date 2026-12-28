// Эталон d7ae0a7, записан до декомпозиции процедурных аудиорецептов.
import './stubs'
import type { ImpactKind } from '../src/engine/audio/synth/contact'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import * as THREE from 'three'
import { AudioManager } from '../src/engine/audio/manager'
import { X } from '../src/engine/ctx'
import { useGame } from '../src/game/store'
import { recordingContext } from './audio-runtime/context'

const result: Record<string, string> = {}
const original = { random: Math.random, interval: globalThis.setInterval, AC: window.AudioContext, phys: X.phys, camera: X.camera }
const names = [
  'hurt',
  'step',
  'click',
  'dry',
  'reload',
  'use',
  'coin',
  'craft',
  'door',
  'pickup',
  'term',
  'ok',
  'bad',
  'hit',
  'level',
  'alarm',
  'unknown',
  '__proto__',
]
let rng = 0,
  tick: (() => void) | undefined
const seed = (value = 173) => {
  rng = 0
  Math.random = () => {
    rng++
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0
    return value / 4294967296
  }
}
const run = (name: string, action: (a: AudioManager, c: AudioContext) => void, init = true, state = 'running') => {
  seed()
  const trace = recordingContext(),
    c = trace.context
  Object.assign(c, { state })
  window.AudioContext = function () {
    return c
  } as any
  tick = undefined
  globalThis.setInterval = ((fn: () => void, ms: number) => {
    tick = fn
    trace.calls.push(['interval', ms])
    return 73
  }) as any
  const a = new AudioManager()
  if (init) a.init()
  action(a, c)
  result[name] = createHash('sha256')
    .update(
      JSON.stringify([
        trace.snapshot(),
        rng,
        {
          ready: a.ready,
          step: a.step16,
          next: a.nextT,
          timer: a.timer,
          village: a.villageT,
          geiger: a.geigerT,
          vol: a.vol,
          state: a.state,
          layers: Object.keys(a.g),
        },
      ]),
    )
    .digest('hex')
}
try {
  X.camera = new THREE.PerspectiveCamera()
  X.camera.position.set(4, 2, -7)
  X.camera.rotation.set(0.2, -0.4, 0.1)
  X.phys = { los: () => true } as any
  run('init', () => {})
  run('init:again', (a) => a.init())
  run('init:resume', (a, c) => {
    Object.assign(c, { state: 'suspended' })
    a.init()
  })
  run(
    'init:unavailable',
    (a) => {
      window.AudioContext = function () {
        throw Error('Нет WebAudio')
      } as any
      a.init()
      assert.equal(a.ready, false)
    },
    false,
  )
  run(
    'not-ready',
    (a) => {
      for (const n of names) a.sfx(n)
      a.shot('pistol')
      a.impact(new THREE.Vector3(), 'metal')
      a.explosion(new THREE.Vector3())
      a.footstep('metal')
      a.titleAmbient(true)
      a.suspend(true)
      a.update(1, a.state)
      a.synthesis.schedule()
    },
    false,
  )
  for (const name of names) run('sfx:' + name, (a) => a.sfx(name))
  for (const kind of ['pistol', 'auto', 'shotgun', 'rifle', 'sniper', 'energy', 'melee', 'throw', 'drone', 'unknown'])
    for (const spatial of [false, true])
      run('shot:' + kind + ':' + spatial, (a) => a.shot(kind, spatial ? new THREE.Vector3(8, 1, -3) : null))
  for (const visible of [false, true]) {
    X.phys = { los: () => visible } as any
    for (const kind of ['flesh', 'wood', 'metal', 'unknown'] as ImpactKind[])
      run('impact:' + kind + ':' + visible, (a) => a.impact(new THREE.Vector3(9, 2, 4), kind))
    run('explosion:' + visible, (a) => a.explosion(new THREE.Vector3(9, 2, 4)))
  }
  for (const surface of ['dust', 'concrete', 'metal', 'wood'] as const)
    for (const gait of ['walk', 'crouch', 'sprint'] as const) run('footstep:' + surface + ':' + gait, (a) => a.footstep(surface, gait))
  for (const on of [false, true]) {
    run('title:' + on, (a) => a.titleAmbient(on))
    run('suspend:' + on, (a) => a.suspend(on))
  }
  for (const ready of [false, true])
    run('volumes:' + ready, (a) => a.setVolumes({ ...useGame.getState().settings, volMaster: 0.3, volVoice: 0, volSfx: 1 }), ready)
  for (const level of [0, 1, 2])
    run('schedule:' + level, (a, c) => {
      a.state = { ...a.state, threat: level ? 0.4 : 0, combat: level === 2 }
      a.nextT = 0
      for (let i = 0; i < 40; i++) {
        Object.assign(c, { currentTime: i * 0.21 })
        tick!()
      }
    })
  run('schedule:suspended', (a) => a.synthesis.schedule(), true, 'suspended')
  for (const zone of ['wild', 'settlement', 'archon'] as const)
    for (const combat of [false, true])
      for (const indoor of [false, true])
        for (const night of [0, 1])
          run(`update:${zone}:${combat}:${indoor}:${night}`, (a) => {
            a.villageT = 0
            a.geigerT = -1
            for (let i = 0; i < 4; i++)
              a.update(12, { zone, combat, indoor, night, threat: 0.6, rad: i % 2 ? 0 : 0.7, hp: 0.2, moving: true })
          })
  const fixture = new URL('./fixtures/audio-runtime.json', import.meta.url)
  if (process.env.RECORD_AUDIO_RUNTIME === '1') writeFileSync(fixture, JSON.stringify(result, null, 2) + '\n')
  else
    assert.deepEqual(
      result,
      JSON.parse(readFileSync(fixture, 'utf8')),
      'Изменены WebAudio-команды, sample buffers, RNG, таймеры или состояние менеджера',
    )
  console.log(`AUDIO RUNTIME OK: ${Object.keys(result).length} точных трасс d7ae0a7`)
} finally {
  Math.random = original.random
  globalThis.setInterval = original.interval
  window.AudioContext = original.AC
  X.phys = original.phys
  X.camera = original.camera
}
