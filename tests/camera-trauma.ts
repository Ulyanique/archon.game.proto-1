import assert from 'node:assert/strict'
import { CameraTrauma } from '../src/engine/camera-trauma'

const trauma = new CameraTrauma({ decay: 1, frequency: 10, maxOffset: 0.1, maxRoll: 0.02 })
const sample = trauma.update(0)
assert.equal(sample.x, 0)
assert.equal(sample.y, 0)
assert.equal(sample.roll, 0)

trauma.add(0.4)
const first = trauma.update(0.01)
assert.equal(first, trauma, 'updates reuse the trauma object')
assert.ok(Math.abs(first.x) <= 0.016)
assert.ok(Math.abs(first.y) <= 0.016)
assert.ok(Math.abs(first.roll) <= 0.0032)
const before = [first.x, first.y, first.roll]
const next = trauma.update(0.01)
assert.notDeepEqual([next.x, next.y, next.roll], before, 'shake varies smoothly over time')

const disabled = trauma.update(0.01, false)
assert.equal(disabled.x, 0)
assert.equal(disabled.y, 0)
assert.equal(disabled.roll, 0)
assert.ok(disabled.value < 0.4, 'disabled shake still decays')

trauma.add(10)
assert.equal(trauma.value, 1, 'trauma clamps at one')
trauma.update(2)
assert.equal(trauma.value, 0, 'trauma fades to calm')
trauma.add(0.5)
trauma.reset()
assert.equal(trauma.value, 0)
assert.equal(trauma.x, 0)
assert.equal(trauma.y, 0)
assert.equal(trauma.roll, 0)

console.log('CAMERA TRAUMA OK: bounded seeded shake, reduced-motion gate, decay and reset')
