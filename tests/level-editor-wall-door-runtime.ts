import './stubs'
import assert from 'node:assert/strict'
import { X } from '../src/engine/ctx'
import { spawnLevelBehaviors } from '../src/engine/level-editor/build-level'
import type { LevelDocument } from '../src/engine/level-editor/document'
import { cleanup, reset } from './interaction-runtime/harness'

reset(true)
const document: LevelDocument = {
  version: 1,
  name: 'wall-door-runtime',
  spawn: [10, 0, -4],
  objects: [{
    id: 'wall-a', name: 'Entry wall', model: 'box',
    position: [10, 1.5, -4], rotation: [0, Math.PI / 2, 0], scale: [4, 3, 0.2],
    wall: { version: 1, openings: [{ id: 'entry-door', kind: 'door', offset: 0.5, width: 0.2, height: 0.7, sill: 0, door: true }] },
  }],
}
spawnLevelBehaviors(document, 'test-wall-door')
assert.equal(X.doors.length, 1, 'a door marked on a wall opening spawns through the native door gameplay system')
const door = X.doors[0]
assert.equal(door.spec.id, 'test-wall-door:wall-a:entry-door:door')
assert.equal(door.spec.w, 0.8)
assert.ok(Math.abs(door.spec.h - 2.1) < 1e-12)
assert.ok(Math.abs(door.mesh.position.x - 10) < 1e-12)
assert.ok(Math.abs(door.mesh.position.y) < 1e-12, 'native door origin sits at the wall floor')
assert.ok(Math.abs(door.mesh.position.z + 4.4) < 1e-12, 'native door uses the wall yaw and opening offset')
cleanup()
console.log('parametric wall openings spawn correctly positioned native interactive doors')
