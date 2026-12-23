import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { X } from '../src/engine/ctx'
import { resolveHit } from '../src/engine/combat/hit'
import { explode } from '../src/engine/combat/explosion'
import { Physics } from '../src/engine/physics'
import { spawnProp, removeProp } from '../src/engine/interact/props'
import { crateDurability, damagePropHealth } from '../src/engine/interact/prop-parts/durability'

assert.equal(crateDurability('rust', 1), 80, 'standard cover crates take several ordinary hits')
assert.equal(crateDurability('mil', 0.5), 40, 'smaller breakable crates have proportionally less durability')
assert.equal(crateDurability('metal', 1), null, 'metal crates remain indestructible')
assert.equal(crateDurability('rust', Number.NaN), 80, 'invalid authored sizes fall back to a safe default')

const cover = { hp: 80, destructible: true, dead: false }
assert.equal(damagePropHealth(cover, 24), false, 'non-lethal damage keeps the cover in place')
assert.equal(cover.hp, 56)
assert.equal(damagePropHealth(cover, 100), true, 'lethal damage requests one break transition')
assert.equal(cover.hp, 0, 'overkill clamps health to zero')
cover.dead = true
assert.equal(damagePropHealth(cover, 1), false, 'a dead prop cannot break twice')
assert.equal(damagePropHealth({ hp: 9999, destructible: false }, 9999), false, 'non-destructible props ignore damage')
assert.equal(damagePropHealth({ hp: 80, destructible: true }, Number.NaN), false, 'invalid damage is ignored')

const previousPhys = X.phys
X.phys = await Physics.create()
X.scene = new THREE.Scene()
X.props = []
X.interactables = []
X.propMods = {}
X.fxMeshes = []
X.player = { held: null } as any
const breakable = spawnProp('cover-test', 'crate', 'rust', 0, 1, 0, 1, 'test-chunk')!
const metal = spawnProp('metal-test', 'crate', 'metal', 2, 1, 0, 1, 'test-chunk')!
assert.equal(breakable.hp, 80)
assert.equal(breakable.destructible, true)
assert.equal(metal.destructible, false)
const projectile = {
  mesh: new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()),
  pos: new THREE.Vector3(),
  prev: new THREE.Vector3(),
  vel: new THREE.Vector3(0, 0, -20),
  dmg: 40,
  owner: 'player' as const,
  gravity: false,
  life: 1,
  mass: 1,
  partMul: 1,
  kind: 'bullet' as const,
}
const impact = { owner: { kind: 'prop', ref: breakable }, point: new THREE.Vector3(), normal: new THREE.Vector3(0, 1, 0), dist: 1, collider: breakable.col }
resolveHit(projectile, impact as any)
assert.equal(breakable.hp, 40, 'projectile damage weakens crate cover')
assert.equal(breakable.dead, undefined)
X.actors = []
X.fxLights = [{ l: new THREE.PointLight(), t: 0, max: 0, i: 0 }]
X.noises = []
X.player = { held: null, pos: new THREE.Vector3(100, 1, 0), vel: new THREE.Vector3(), blind: 0 } as any
explode(new THREE.Vector3(0, 1, 0), 8, 80, 'player')
assert.equal(breakable.dead, true, 'an explosion can finish weakened cover')
assert.ok(!X.props.includes(breakable), 'broken cover is removed from the live props list')
assert.deepEqual(X.propMods['cover-test'], [0, -9999, 0], 'a tombstone prevents the streamed chunk from respawning the broken crate')
assert.equal(spawnProp('cover-test', 'crate', 'rust', 0, 1, 0, 1, 'test-chunk'), null, 'the persisted tombstone suppresses respawn')
assert.equal(damagePropHealth(metal, 10000), false, 'metal cover remains non-destructible')
removeProp(metal)
X.phys.world.free()
X.phys = previousPhys

console.log('destructible cover projectile/explosion damage, durability gates and streamed persistence passed')
