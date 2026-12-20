import assert from 'node:assert/strict'
import { GamepadHaptics, type HapticPad } from '../src/engine/haptics'

let now = 1000
const effects: { type: string; params: { duration: number; strongMagnitude: number; weakMagnitude: number; startDelay?: number } }[] = []
const pad: HapticPad = {
  connected: true,
  vibrationActuator: {
    playEffect: (type, params) => {
      effects.push({ type, params })
      return Promise.resolve()
    },
  },
}
const rumble = new GamepadHaptics({ getPads: () => [pad], now: () => now })
assert.equal(rumble.hit(10), true)
assert.deepEqual(effects[0], {
  type: 'dual-rumble',
  params: { duration: 90, strongMagnitude: 0.25, weakMagnitude: 0.1375, startDelay: 0 },
})
assert.equal(rumble.hit(10), false, 'nearby small hits are rate-limited')
assert.equal(rumble.hit(60), true, 'a much stronger hit can cut through a weaker pulse')
assert.equal(effects.length, 2)
assert.equal(effects[1].params.strongMagnitude, 0.65)
now += 100
assert.equal(rumble.hit(1), true)
assert.equal(rumble.pulses, 3)

const disconnected = new GamepadHaptics({ getPads: () => [{ connected: false, vibrationActuator: pad.vibrationActuator }], now: () => now })
assert.equal(disconnected.hit(30), false)
const unsupported = new GamepadHaptics({ getPads: () => [null, {}], now: () => now })
assert.equal(unsupported.hit(30), false)
rumble.enabled = false
assert.equal(rumble.hit(50), false)
rumble.reset()
assert.equal(rumble.pulses, 0)

console.log('GAMEPAD HAPTICS OK: dual-rumble, rate limit, strong-hit priority and safe fallbacks')
