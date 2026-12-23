import assert from 'node:assert/strict'
import { ActorHitResponse } from '../src/engine/actors/actor-hit-response'
import { advanceImpactStop, MAX_PLAYER_HIT_STOP, playerHitStopDuration } from '../src/engine/actors/impact-stop'

const response = new ActorHitResponse()
response.kick(-3, 4, 0.08)
const first = response.update(1 / 60)
assert.ok(first.x < 0 && first.z > 0, 'spring follows normalized impact-away direction')
assert.ok(Math.hypot(first.x, first.z) <= 0.14 + 1e-9, 'offset is bounded')

// Repeated hits stack velocity, but the visual displacement remains bounded and settles.
for (let i = 0; i < 20; i++) response.kick(0, 1, 0.14)
for (let i = 0; i < 120; i++) response.update(1 / 60)
assert.deepEqual(response.offset, { x: 0, z: 0 }, 'response returns to the actor origin')

response.kick(1, 0, 1)
assert.ok(Math.hypot(...Object.values(response.update(1 / 60))) <= 0.14 + 1e-9, 'large impulses stay bounded')
const before = { ...response.offset }
response.update(Number.NaN)
assert.deepEqual(response.offset, before, 'invalid frame time does not corrupt response state')
response.clear()
assert.deepEqual(response.offset, { x: 0, z: 0 }, 'clear resets response immediately')

const lightHit = playerHitStopDuration('player', 10, true)
const heavyHit = playerHitStopDuration('player', 40, true)
assert.ok(lightHit > 0 && heavyHit > lightHit, 'stronger player hits get a slightly longer local impact pause')
assert.equal(playerHitStopDuration('player', 1000, true), MAX_PLAYER_HIT_STOP, 'impact pause has a strict cap')
assert.equal(playerHitStopDuration('enemy', 40, true), 0, 'enemy hits never pause the target animation')
assert.equal(playerHitStopDuration('player', 40, false), 0, 'fatal hits do not pause an actor already entering death cleanup')
assert.equal(playerHitStopDuration('player', Number.NaN, true), 0, 'invalid damage cannot create an impact pause')
const pauseFrame = advanceImpactStop(0.04, 1 / 60)
assert.equal(pauseFrame.animationDt, 0, 'a local impact pause freezes only the actor animation')
assert.ok(Math.abs(pauseFrame.remaining - (0.04 - 1 / 60)) < 1e-9)
const partialFrame = advanceImpactStop(0.01, 1 / 60)
assert.ok(Math.abs(partialFrame.animationDt - (1 / 60 - 0.01)) < 1e-9, 'animation resumes for the unpaused fraction of a long frame')
assert.equal(partialFrame.remaining, 0)

console.log('actor hit response and local impact stop ok')
