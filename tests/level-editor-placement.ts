import assert from 'node:assert/strict'
import { boundsSupportSpawn, positionObjectOnSurface, snapPlacementPoint, wallSegmentTransform } from '../src/engine/level-editor/placement'

assert.deepEqual(positionObjectOnSurface([2, 0.7, -3], 0.7), [2, 0, -3], 'kit geometry authored from its feet should be lowered from the legacy hover offset')
assert.deepEqual(positionObjectOnSurface([0, 0, 0], -0.5), [0, 0.5, 0], 'centered primitives should be raised by half their height onto the ground')
const elevated = positionObjectOnSurface([4, 1.2, 5], 0.4, 1)
assert.equal(elevated[0], 4)
assert.ok(Math.abs(elevated[1] - 1.8) < 1e-12, 'placement on an explicit surface aligns world bounds to that surface')
assert.equal(elevated[2], 5)
assert.equal(boundsSupportSpawn({ min: [-10, -0.5, -10], max: [10, 0, 10] }, [0, 0, 0]), true, 'starter floor supports the default spawn')
assert.equal(boundsSupportSpawn({ min: [-1, 0.5, -1], max: [1, 1.5, 1] }, [0, 0, 0]), false, 'floating geometry is not treated as spawn support')
assert.equal(boundsSupportSpawn({ min: [5, -0.5, 5], max: [10, 0, 10] }, [0, 0, 0]), false, 'floor away from the spawn does not count as support')
assert.deepEqual(snapPlacementPoint([1.2, 0, -1.8], 0.5), [1, 0, -2], 'wall anchors snap to the configured scene grid')
assert.deepEqual(wallSegmentTransform([0, 0, 0], [4, 0, 0]), { position: [2, 1.5, 0], scale: [4, 3, 0.2], rotation: [0, 0, 0] })
const diagonalWall = wallSegmentTransform([1, 0, 2], [4, 0, 6], 2.5, 0.3)
assert.ok(diagonalWall && Math.abs(diagonalWall.scale[0] - 5) < 1e-12)
assert.ok(diagonalWall && Math.abs(diagonalWall.rotation[1] + Math.atan2(4, 3)) < 1e-12, 'wall orientation follows the drawn segment')
assert.equal(wallSegmentTransform([0, 0, 0], [0.1, 0, 0]), null, 'wall tool rejects accidental near-zero segments')
console.log('level editor ground placement bounds alignment passed')
