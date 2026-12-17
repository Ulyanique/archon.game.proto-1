import assert from 'node:assert/strict'
import { isLevelDocument } from '../src/engine/level-editor/document'

const valid = {
  version: 1,
  name: 'test-room',
  spawn: [0, 0, 0],
  objects: [{ id: 'wall-1', name: 'North wall', model: 'box', position: [0, 2, -4], rotation: [0, 0, 0], scale: [8, 4, 0.2], color: '#84847a' }],
}
assert.equal(isLevelDocument(valid), true)
assert.equal(isLevelDocument({ ...valid, objects: [{ ...valid.objects[0], model: 'unknown' }] }), false)
assert.equal(isLevelDocument({ ...valid, objects: [{ ...valid.objects[0], id: '../escape' }] }), false)
assert.equal(isLevelDocument({ ...valid, objects: [valid.objects[0], valid.objects[0]] }), false)
assert.equal(isLevelDocument({ ...valid, objects: [{ ...valid.objects[0], scale: [1, 0, 1] }] }), false)
assert.equal(isLevelDocument({ ...valid, objects: [{ ...valid.objects[0], position: [Number.NaN, 0, 0] }] }), false)
assert.equal(isLevelDocument({ ...valid, objects: [{ ...valid.objects[0], model: 'sign-residential' }] }), true)
assert.equal(isLevelDocument({ ...valid, objects: Array.from({ length: 5001 }, (_, index) => ({ ...valid.objects[0], id: `model-${index}` })) }), false)
console.log('level editor document schema and repository-write safety passed')
