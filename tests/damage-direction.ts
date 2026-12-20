import assert from 'node:assert/strict'
import { damageBearing } from '../src/ui/Hud/damage-direction'

const origin = { x: 0, z: 0 }
const forward = { x: 0, z: -1 }
const near = (actual: number | null, expected: number, label: string) => {
  assert.notEqual(actual, null, label)
  assert.ok(Math.abs(actual! - expected) < 1e-9, `${label}: expected ${expected}, got ${actual}`)
}

near(damageBearing({ x: 0, z: -8 }, origin, forward), 0, 'front source is centered')
near(damageBearing({ x: 8, z: 0 }, origin, forward), Math.PI / 2, 'right source is clockwise')
near(damageBearing({ x: 0, z: 8 }, origin, forward), Math.PI, 'rear source is behind')
near(damageBearing({ x: -8, z: 0 }, origin, forward), -Math.PI / 2, 'left source is counter-clockwise')
near(damageBearing({ x: 0, z: -5 }, origin, { x: 1, z: 0 }), -Math.PI / 2, 'bearing accounts for camera yaw')
assert.equal(damageBearing(origin, origin, forward), null, 'zero-distance environmental source has no bearing')
assert.equal(damageBearing({ x: 1, z: 1 }, origin, { x: 0, z: 0 }), null, 'degenerate camera forward has no bearing')
assert.equal(damageBearing({ x: Number.NaN, z: 1 }, origin, forward), null, 'non-finite sources are ignored')

console.log('damage direction ok')
