import assert from 'node:assert/strict'
import { AdaptiveQuality, adaptivePixelRatio } from '../src/engine/adaptive-quality'

assert.equal(adaptivePixelRatio(2, 1.25, 0.8), 1, 'device and selected quality cap the render scale')
assert.equal(adaptivePixelRatio(1, 0.75, 0.6), 0.5, 'adaptive resolution keeps a minimum clarity floor')

const adaptive = new AdaptiveQuality()
assert.deepEqual(adaptive.observe(20), {})
assert.deepEqual(adaptive.observe(20), {})
assert.deepEqual(adaptive.observe(42), {}, 'a normal frame clears accumulated slow windows')
assert.deepEqual(adaptive.observe(20), {})
assert.deepEqual(adaptive.observe(20), {})
assert.deepEqual(adaptive.observe(20), { scale: 0.9 }, 'three sustained slow windows lower resolution once')
assert.deepEqual(adaptive.observe(Number.NaN), {}, 'invalid measurements are ignored')

for (const expected of [0.8, 0.7, 0.6]) {
  adaptive.observe(20)
  adaptive.observe(20)
  assert.deepEqual(adaptive.observe(20), { scale: expected }, 'scale steps down in controlled increments')
}
adaptive.observe(20)
adaptive.observe(20)
assert.deepEqual(adaptive.observe(20), { reduceView: true }, 'view distance is reduced only after resolution reaches its floor')

for (const expected of [0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1]) {
  for (let i = 0; i < 7; i++) assert.deepEqual(adaptive.observe(60), {})
  assert.deepEqual(adaptive.observe(60), { scale: expected }, 'stable headroom gradually restores resolution')
}
for (let i = 0; i < 7; i++) assert.deepEqual(adaptive.observe(60), {})
assert.deepEqual(adaptive.observe(60), { restoreView: true }, 'view distance recovers after resolution is restored')
assert.deepEqual(adaptive.observe(40), {}, 'middle-range performance does not oscillate settings')

console.log('adaptive quality ok')
