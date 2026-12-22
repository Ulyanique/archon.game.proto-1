import assert from 'node:assert/strict'
import { boundsSupportSpawn, positionObjectOnSurface } from '../src/engine/level-editor/placement'

assert.deepEqual(positionObjectOnSurface([2, 0.7, -3], 0.7), [2, 0, -3], 'kit geometry authored from its feet should be lowered from the legacy hover offset')
assert.deepEqual(positionObjectOnSurface([0, 0, 0], -0.5), [0, 0.5, 0], 'centered primitives should be raised by half their height onto the ground')
const elevated = positionObjectOnSurface([4, 1.2, 5], 0.4, 1)
assert.equal(elevated[0], 4)
assert.ok(Math.abs(elevated[1] - 1.8) < 1e-12, 'placement on an explicit surface aligns world bounds to that surface')
assert.equal(elevated[2], 5)
assert.equal(boundsSupportSpawn({ min: [-10, -0.5, -10], max: [10, 0, 10] }, [0, 0, 0]), true, 'starter floor supports the default spawn')
assert.equal(boundsSupportSpawn({ min: [-1, 0.5, -1], max: [1, 1.5, 1] }, [0, 0, 0]), false, 'floating geometry is not treated as spawn support')
assert.equal(boundsSupportSpawn({ min: [5, -0.5, 5], max: [10, 0, 10] }, [0, 0, 0]), false, 'floor away from the spawn does not count as support')
console.log('level editor ground placement bounds alignment passed')
