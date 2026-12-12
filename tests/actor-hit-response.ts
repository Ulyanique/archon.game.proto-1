import assert from 'node:assert/strict'
import { ActorHitResponse } from '../src/engine/actors/actor-hit-response'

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

console.log('actor hit response ok')
