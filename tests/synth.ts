import './stubs'
import assert from 'node:assert/strict'
import { airCutoff, soundDelay } from '../src/engine/audio/acoustics'
import { bedLevels } from '../src/engine/audio/ambience/beds'
import { LAND_CALLS, pickCall } from '../src/engine/audio/ambience/calls'
import { SoundBank } from '../src/engine/audio/bank/bank'
import { SOUND_RECIPES } from '../src/engine/audio/bank/recipes'
import { render, type SoundReply, type SoundRequest } from '../src/engine/audio/bank/worker'
import type { AudioState } from '../src/engine/audio'
import { RATE, seeded } from '../src/engine/audio/synth/dsp'
import { IMPACTS, STEPS } from '../src/engine/audio/synth/contact'
import { BEDS } from '../src/engine/audio/synth/nature'
import { impulse, SPACES, spaceWet } from '../src/engine/audio/synth/space'
import { LANDS } from '../src/engine/lands'
import { ENEMIES } from '../src/game/data'
import { shotVoice } from '../src/engine/actors/shot-voice'
import { impactKind, stepGround } from '../src/engine/surfaces/contact'

const rms = (wave: Float32Array) => Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length)
const pitch = (wave: Float32Array) => { let n = 0; for (let i = 1; i < wave.length; i++) if (wave[i]! >= 0 !== wave[i - 1]! >= 0) n++; return (n / wave.length) * RATE / 2 }

for (const [key, { variants, make }] of SOUND_RECIPES) {
  const waves = Array.from({ length: variants }, (_, i) => make(seeded(100 + i)))
  for (const wave of waves) {
    assert.ok(wave.every(Number.isFinite), `${key}: в звуке нет дыр`)
    assert.ok(wave.every((v) => Math.abs(v) <= 1), `${key}: звук не перегружен`)
    assert.ok(rms(wave) > 0.01, `${key}: звук слышен`)
    if (key.startsWith('bed:')) {
      let jump = 0
      for (let i = 1; i < wave.length; i++) jump = Math.max(jump, Math.abs(wave[i]! - wave[i - 1]!))
      assert.ok(Math.abs(wave[0]! - wave[wave.length - 1]!) <= jump, `${key}: петля замыкается без щелчка`)
    } else assert.ok(Math.abs(wave[wave.length - 1]!) < 0.02, `${key}: звук кончается тишиной`)
  }
  if (variants > 1) assert.notDeepEqual(waves[0], waves[1], `${key}: исполнения разные`)
  assert.deepEqual(make(seeded(100)), waves[0], `${key}: просчёт повторим`)
}
console.log(`ok   ${SOUND_RECIPES.size} звуков: без дыр, перегрузки и щелчков, каждое исполнение своё`)

const tone = (key: string) => pitch(SOUND_RECIPES.get(key)!.make(seeded(7)))
assert.ok(tone('step:sand') > tone('step:concrete') && tone('step:salt') > tone('step:wood'), 'сыпучая земля звонче твёрдой')
assert.ok(tone('impact:stone') > tone('impact:flesh'), 'камень звонче тела')

const energies = SPACES.map((space) => {
  const [left, right] = impulse(space)
  assert.ok(left.every(Number.isFinite) && right.every(Number.isFinite))
  assert.notDeepEqual(left, right, `${space}: у отзвука есть ширина`)
  return left.reduce((sum, v) => sum + v * v, 0)
})
for (const energy of energies) assert.ok(Math.abs(energy - 1) < 0.001, 'громкость отзвука задаёт только место')
assert.ok(impulse('room')[0].length < impulse('tunnel')[0].length && spaceWet('open') < spaceWet('tunnel'))
for (const rate of [22050, 44100, 48000, 96000]) {
  const [left] = impulse('hall', rate)
  assert.ok(Math.abs(left.length / rate - impulse('hall')[0].length / RATE) < 0.001, 'длина отзвука не зависит от звуковой карты')
  assert.ok(left.every(Number.isFinite) && Math.abs(left.reduce((sum, v) => sum + v * v, 0) - 1) < 0.001)
}
console.log('ok   пять мест звучат по-своему и одинаково громко')

const state: AudioState = { threat: 0, combat: false, night: 0, rad: 0, indoor: false, zone: 'wild', hp: 1, moving: false }
assert.ok(Object.values(bedLevels(state)).every((v) => v === 0), 'без ландшафта петель нет')
const signature = new Set(LANDS.map((land) => JSON.stringify(bedLevels({ ...state, land }))))
assert.equal(signature.size, LANDS.length, 'у каждого ландшафта свой фон')
const day = bedLevels({ ...state, land: 'steppe' }), night = bedLevels({ ...state, land: 'steppe', night: 1 }), storm = bedLevels({ ...state, land: 'dunes', storm: 1 })
assert.ok(day.heat > 0 && day.crickets === 0 && night.crickets > 0 && night.heat === 0, 'днём звенит жара, ночью сверчки')
assert.ok(storm.crickets === 0 && storm.heat === 0 && storm.hiss > bedLevels({ ...state, land: 'dunes' }).hiss, 'в бурю живое молчит, песок шипит')
assert.equal(bedLevels({ ...state, land: 'steppe', night: 1, rad: 0.5 }).crickets, 0, 'в фонящей земле никто не живёт')
for (const land of LANDS) for (const night of [0, 0.5, 1]) for (let roll = 0; roll < 1; roll += 0.05) {
  const call = pickCall(land, night, roll)
  assert.ok(call && LAND_CALLS[land].includes(call) && SOUND_RECIPES.has(`call:${call.kind}`))
}
for (let roll = 0; roll < 1; roll += 0.05) { assert.notEqual(pickCall('deadwood', 0, roll)?.kind, 'owl'); assert.notEqual(pickCall('mesa', 1, roll)?.kind, 'raven') }
console.log('ok   фон и редкие звуки следуют месту, времени суток, буре и радиации')

assert.ok(airCutoff(5) > 14000 && airCutoff(200) < 1000 && airCutoff(5000) === 420)
assert.ok(soundDelay(0) === 0 && soundDelay(100) > 0.25 && soundDelay(9999) <= 1.1)
assert.equal(stepGround('dust', 'dunes', true), 'sand')
assert.equal(stepGround('dust', 'dunes', false), 'dust', 'обочина остаётся обочиной')
assert.equal(stepGround('metal', 'salt', true), 'metal')
for (const land of LANDS) assert.ok((STEPS as readonly string[]).includes(stepGround('dust', land, true)))
assert.equal(impactKind({ kind: 'actor', ref: { def: { machine: true } } }), 'metal')
assert.equal(impactKind({ kind: 'actor', ref: { def: {} } }), 'flesh')
assert.equal(impactKind({ kind: 'terrain' }), 'dust')
assert.equal(impactKind({ kind: 'prop', ref: { kind: 'barrel' } }), 'metal')
assert.equal(impactKind({ kind: 'prop', ref: { kind: 'crate', destructible: true } }), 'wood')
assert.equal(impactKind({ kind: 'prop', ref: { kind: 'crate', destructible: false } }), 'metal')
assert.equal(impactKind({ kind: 'static', surface: 'metal' }), 'metal')
assert.equal(impactKind({ kind: 'static' }), 'stone')
assert.equal(impactKind(undefined), 'stone')
const gun = { rpm: 120, range: 60, vel: 700 }
assert.equal(shotVoice('drone', gun), 'drone')
assert.equal(shotVoice('humanoid', { ...gun, pellets: 7 }), 'shotgun')
assert.equal(shotVoice('humanoid', { ...gun, vel: 90 }), 'energy')
assert.deepEqual(['raider', 'raider_heavy', 'sniper_cult', 'walker', 'turret'].map((id) => shotVoice(ENEMIES[id]!.kind, ENEMIES[id]!.weapon)), ['auto', 'shotgun', 'sniper', 'energy', 'drone'])
for (const enemy of Object.values(ENEMIES)) if (!enemy.weapon.melee) assert.ok(SOUND_RECIPES.has(`shot:${shotVoice(enemy.kind, enemy.weapon)}`), enemy.name)
assert.equal(new Set(IMPACTS).size, 5)
console.log('ok   удар и шаг звучат тем, чего коснулись')

// Банк: ничего не готово — тишины нет, играет прежний вариант; готово — исполнения не повторяются подряд.
const orders: { request: SoundRequest; done: (reply: SoundReply) => void }[] = []
let closed = false
const context = { sampleRate: 44100, createBuffer: (channels: number, length: number, sampleRate: number) => ({ channels, length, sampleRate, copyToChannel() {} }) } as unknown as BaseAudioContext
const bank = new SoundBank(context, { request: (request, done) => orders.push({ request, done }), dispose: () => { closed = true } })
assert.equal(bank.pick('step:sand'), null)
assert.equal(bank.space('room'), null)
assert.equal(orders.length, SPACES.length + [...SOUND_RECIPES.values()].reduce((sum, recipe) => sum + recipe.variants, 0))
for (const { request, done } of orders.filter(({ request }) => request.kind === 'space' || request.key === 'step:sand')) done(render(request)!)
for (const space of SPACES) assert.equal(bank.space(space)?.sampleRate, 44100, 'свёртка принимает только частоту звуковой карты')
assert.ok(bank.space('room') && bank.has('step:sand') && !bank.has('step:ash'))
for (let i = 0, last = bank.pick('step:sand'); i < 60; i++) { const next = bank.pick('step:sand'); assert.notEqual(next, last, 'одно исполнение не звучит дважды подряд'); last = next }
assert.equal(render({ kind: 'sound', key: 'нет такого', variant: 0 }), null)
bank.dispose()
assert.ok(closed && !bank.has('step:sand') && BEDS.length === 5)
console.log('ok   банк отдаёт готовое, не повторяется и освобождается')
console.log('\nSYNTH OK')
