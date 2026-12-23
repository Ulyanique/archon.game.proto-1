import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Physics, RAPIER } from '../src/engine/physics'
import { audio } from '../src/engine/audio'
import { AudioManagerUpdate } from '../src/engine/audio/manager-methods/update'
import { X } from '../src/engine/ctx'
import { spawnProp } from '../src/engine/interact'
import { footstepLayers, footstepSurface, surfaceForMaterial, surfaceForOwner, type FootstepSurface } from '../src/engine/surfaces'

assert.equal(surfaceForMaterial('concrete2'), 'concrete')
assert.equal(surfaceForMaterial('plaza'), 'concrete')
assert.equal(surfaceForMaterial('rust'), 'metal')
assert.equal(surfaceForMaterial('hazard'), 'metal')
assert.equal(surfaceForMaterial('wood'), 'wood')
assert.equal(surfaceForOwner({ kind: 'terrain' }), 'dust')
assert.equal(surfaceForOwner({ kind: 'lift' }), 'metal')
assert.equal(surfaceForOwner({ kind: 'prop', ref: { kind: 'crate' } }), 'wood')
assert.equal(surfaceForOwner({ kind: 'prop', ref: { kind: 'barrel' } }), 'metal')
assert.equal(surfaceForOwner({ kind: 'static', surface: 'wood' }), 'wood')
assert.equal(surfaceForOwner(undefined), 'dust')
console.log('ok   материалы пола, подъёмника и физических предметов')

const surfaces: FootstepSurface[] = ['dust', 'concrete', 'metal', 'wood']
const signatures = surfaces.map((s) => JSON.stringify(footstepLayers(s, 'walk', 0.5)))
assert.equal(new Set(signatures).size, surfaces.length)
for (const surface of surfaces) {
  const walk = footstepLayers(surface, 'walk', 0.5)
  const crouch = footstepLayers(surface, 'crouch', 0.5)
  const sprint = footstepLayers(surface, 'sprint', 0.5)
  assert.ok(walk.length >= 2)
  for (let i = 0; i < walk.length; i++) {
    assert.ok(crouch[i].gain < walk[i].gain && walk[i].gain < sprint[i].gain)
    assert.ok(walk[i].frequency > 0 && walk[i].duration > 0)
  }
  for (const variation of [-1, 0, 1, 2, NaN]) {
    for (const p of footstepLayers(surface, 'walk', variation)) assert.ok(Number.isFinite(p.gain) && p.gain > 0 && Number.isFinite(p.frequency))
  }
  // Полученный план не может испортить общую палитру звуков.
  const copy = footstepLayers(surface, 'walk', 0.5); copy[0].gain = 99
  assert.deepEqual(footstepLayers(surface, 'walk', 0.5), walk)
}
console.log('ok   четыре разных тембра, вариативность и громкость походок')

// Проверяем реальный путь из AudioManager к синтезаторам, без звуковой карты.
const calls: unknown[][] = []
const a = audio as any
const oldNoise = a.noise, oldTone = a.tone
try {
  a.noise = (...args: unknown[]) => calls.push(['noise', ...args])
  a.tone = (...args: unknown[]) => calls.push(['tone', ...args])
  audio.footstep('metal'); assert.equal(calls.length, 0)
  a.ready = true
  for (const surface of surfaces) {
    calls.length = 0
    audio.footstep(surface)
    assert.equal(calls.length, footstepLayers(surface).length)
    assert.equal(calls[0][0], 'noise')
    assert.equal(calls[1][0], 'tone')
  }
} finally { a.noise = oldNoise; a.tone = oldTone; a.ready = false }
console.log('ok   аудиоменеджер воспроизводит слои только после инициализации')

// Комнатные события остаются редкими/локальными, а включённый душ даёт тихий фон только в ванной.
const roomCalls: unknown[][] = []
const oldCamera = X.camera
X.camera = new THREE.PerspectiveCamera()
const audioProbe: any = {
  ready: true,
  ctx: { currentTime: 0, listener: {} },
  music: { gain: { setTargetAtTime() {} } },
  amb: { gain: { setTargetAtTime() {} } },
  vol: { music: 1, amb: 1 },
  g: Object.fromEntries(['drone', 'pad', 'arch', 'sub', 'wind', 'hum', 'voices', 'metal'].map((n) => [n, { gain: { setTargetAtTime() {} } }])),
  voicesFilter: null,
  windFilter: { frequency: { setTargetAtTime() {} } },
  villageT: 100,
  homeSoundT: 100,
  homeSoundRoom: 'bathroom',
  showerSoundT: 0,
  stormGustT: 3,
  geigerT: 100,
  synthesis: {
    noise: (...args: unknown[]) => roomCalls.push(['noise', ...args]),
    tone: (...args: unknown[]) => roomCalls.push(['tone', ...args]),
  },
}
try {
  AudioManagerUpdate.call(audioProbe, 1 / 60, {
    threat: 0, combat: false, night: 0, rad: 0, indoor: true, homeRoom: 'bathroom', homeShower: true,
    zone: 'wild', hp: 1, moving: false,
  })
  assert.equal(roomCalls.length, 2, 'душ создаёт два тихих слоя шума')
  assert.ok(roomCalls.every((c) => c[0] === 'noise'))
  roomCalls.length = 0
  AudioManagerUpdate.call(audioProbe, 1 / 60, {
    threat: 0, combat: false, night: 0, rad: 0, indoor: true, homeRoom: 'bedroom', homeShower: true,
    zone: 'wild', hp: 1, moving: false,
  })
  assert.equal(roomCalls.length, 0, 'шум душа не слышен в спальне и сбрасывает интервал')
  AudioManagerUpdate.call(audioProbe, 1 / 60, {
    threat: 0, combat: false, night: 0, rad: 0, indoor: true, homeRoom: 'bathroom', homeShower: false,
    zone: 'wild', hp: 1, moving: false,
  })
  assert.equal(roomCalls.length, 0, 'выключенный душ не создаёт шумовых слоёв')

  // Room changes wait several seconds before the next household cue; the cue palette is room-specific.
  audioProbe.homeSoundRoom = 'bathroom'
  audioProbe.homeSoundT = 0
  AudioManagerUpdate.call(audioProbe, 1 / 60, {
    threat: 0, combat: false, night: 0, rad: 0, indoor: true, homeRoom: 'bedroom', homeShower: false,
    zone: 'wild', hp: 1, moving: false,
  })
  assert.equal(roomCalls.length, 0, 'смена комнаты не звучит сразу')
  assert.ok(audioProbe.homeSoundT >= 3.9 && audioProbe.homeSoundT <= 7)
  audioProbe.homeSoundRoom = 'bedroom'
  audioProbe.homeSoundT = 0.01
  AudioManagerUpdate.call(audioProbe, 0.02, {
    threat: 0, combat: false, night: 0, rad: 0, indoor: true, homeRoom: 'bedroom', homeShower: false,
    zone: 'wild', hp: 1, moving: false,
  })
  assert.deepEqual(roomCalls.map((c) => c[0]), ['tone', 'noise'], 'спальня звучит мягким деревом и шелестом ткани')
  roomCalls.length = 0
  audioProbe.homeSoundRoom = 'bathroom'
  audioProbe.homeSoundT = 0.01
  AudioManagerUpdate.call(audioProbe, 0.02, {
    threat: 0, combat: false, night: 0, rad: 0, indoor: true, homeRoom: 'bathroom', homeShower: false,
    zone: 'wild', hp: 1, moving: false,
  })
  assert.deepEqual(roomCalls.map((c) => c[0]), ['tone', 'tone'], 'ванная звучит отдельным тихим звоном капли/трубы')

  roomCalls.length = 0
  audioProbe.stormGustT = 0
  AudioManagerUpdate.call(audioProbe, 0.02, {
    threat: 0, combat: false, night: 0, rad: 0, storm: 0.8, indoor: false, zone: 'wild', hp: 1, moving: false,
  })
  assert.deepEqual(roomCalls.map((c) => c[0]), ['noise'], 'порыв ветра звучит только снаружи при заметном шторме')
  assert.equal(roomCalls[0][6], 'lowpass')
  assert.ok(audioProbe.stormGustT >= 5 && audioProbe.stormGustT <= 12)
  roomCalls.length = 0
  audioProbe.stormGustT = 0
  AudioManagerUpdate.call(audioProbe, 0.02, {
    threat: 0, combat: false, night: 0, rad: 0, storm: 0.8, indoor: true, zone: 'wild', hp: 1, moving: false,
  })
  assert.equal(roomCalls.length, 0, 'штормовые порывы не слышны в помещении')
  assert.equal(audioProbe.stormGustT, 3, 'выход из помещения не несёт просроченный таймер')
} finally { X.camera = oldCamera }
console.log('ok   редкие бытовые события привязаны к спальне/ванне; шум душа тихий, а штормовые порывы слышны только снаружи')

// Настоящий Rapier: ближайший пол побеждает грунт и не перехватывается актором.
const phys = await Physics.create()
try {
  const body = phys.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 1.02, 0))
  const playerCol = phys.world.createCollider(RAPIER.ColliderDesc.capsule(0.55, 0.35), body)
  phys.own(playerCol, { kind: 'player' })
  phys.staticBox(0, -0.1, 0, 10, 0.1, 10, 0, { kind: 'terrain' })
  const slab = phys.staticBox(0, 0.06, 0, 2, 0.06, 2, 0, { kind: 'static', surface: 'metal' })
  phys.staticBox(0, 0.65, 0, 0.2, 0.1, 0.2, 0, { kind: 'actor' })
  phys.step()
  assert.equal(footstepSurface(phys, new THREE.Vector3(0, 1.02, 0), body, 0.55), 'metal')
  assert.equal(footstepSurface(phys, new THREE.Vector3(0, 0.72, 0), body, 0.25), 'metal')
  assert.equal(footstepSurface(phys, new THREE.Vector3(5, 0.92, 0), body, 0.55), 'dust')
  // Луч не достаёт до этажа внизу во время прыжка.
  assert.equal(footstepSurface(phys, new THREE.Vector3(0, 4, 0), body, 0.55), 'dust')
  // Не поддельная форма ref: используем настоящий spawnProp из игры.
  X.phys = phys; X.scene = new THREE.Scene(); X.props = []; X.propMods = {}; X.now = 0
  const crate = spawnProp('audio-crate', 'crate', 'wood', 3, 0.6, 0, 1)!
  const barrel = spawnProp('audio-barrel', 'barrel', 'rust', 6, 0.55, 0, 1)!
  phys.step()
  assert.equal(footstepSurface(phys, new THREE.Vector3(3, crate.body.translation().y + 1.4, 0), body, 0.55), 'wood')
  assert.equal(footstepSurface(phys, new THREE.Vector3(6, barrel.body.translation().y + 1.35, 0), body, 0.55), 'metal')
  phys.removeCollider(slab); phys.step()
  assert.equal(footstepSurface(phys, new THREE.Vector3(0, 0.92, 0), body, 0.55), 'dust')
} finally { phys.world.free() }
console.log('ok   контакт стоя/сидя, переход на грунт, фильтрация акторов, короткий луч')
console.log('\nAUDIO OK')
