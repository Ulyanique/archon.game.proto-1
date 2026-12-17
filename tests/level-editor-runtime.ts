import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { buildLevelScene, disposeLevelScene } from '../src/engine/level-editor/build-level'
import { Physics } from '../src/engine/physics'
import type { LevelDocument } from '../src/engine/level-editor/document'

const physics = await Physics.create()
const scene = new THREE.Scene()
const document: LevelDocument = {
  version: 1, name: 'runtime-test', spawn: [0, 0, 0],
  objects: [
    { id: 'floor', name: 'floor', model: 'box', position: [0, -0.15, 0], rotation: [0, 0, 0], scale: [8, 0.3, 8], color: '#777777' },
    { id: 'wall', name: 'wall', model: 'box', position: [0, 1.5, -3.8], rotation: [0, 0, 0], scale: [8, 3, 0.4], color: '#888888' },
  ],
}
const built = buildLevelScene(document, scene, physics)
assert.equal(scene.getObjectByName('editor-level:runtime-test'), built.root)
assert.equal(built.root.children.length, 2, 'each placed model keeps an independent root')
assert.equal(built.colliders.length, 2, 'each static object receives a matching Rapier collider')
physics.step()
const floorHit = physics.raycast(new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, -1, 0), 4)
assert.ok(floorHit && floorHit.owner?.ref === 'floor', 'spawn ray hits the authored floor collider')
const wallHit = physics.raycast(new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(0, 0, -1), 5)
assert.ok(wallHit && wallHit.owner?.ref === 'wall', 'playtest ray hits the authored wall collider')
disposeLevelScene(scene, physics, built)
assert.equal(scene.getObjectByName('editor-level:runtime-test'), undefined)
assert.equal(physics.raycast(new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, -1, 0), 4), null, 'scene cleanup removes physics colliders')
console.log('level editor playtest geometry, per-object collision and cleanup passed')
