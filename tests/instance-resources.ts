import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { X } from '../src/engine/ctx'
import { Physics } from '../src/engine/physics'
import { createPlayer } from '../src/engine/player/body'
import { spawnProp, removeProp } from '../src/engine/interact/props'
import { spawnLift } from '../src/engine/interact/lifts'
import { spawnSecret, secrets } from '../src/engine/interact/secrets'
import { despawnChunk } from '../src/engine/interact/despawning'
import { BOX, CYL } from '../src/engine/models/primitives'
import { mat } from '../src/engine/materials'
import { routineCargo } from '../src/engine/actors/actor-resources'
import { disposeAssembly } from '../src/engine/assemblies'
X.scene = new THREE.Scene()
X.phys = await Physics.create()
X.props = []
X.actors = []
X.interactables = []
X.doors = []
X.lifts = []
X.propMods = {}
createPlayer(0, 1, 0)
let sharedDisposed = 0
for (const r of [BOX, CYL, mat('rust'), mat('metal')]) r.addEventListener('dispose', () => sharedDisposed++)
for (let cycle = 0; cycle < 4; cycle++) {
  const key = `resources:${cycle}`,
    p = spawnProp('crate', 'crate', 'rust', 0, 1, 0, 1, key)!,
    grenade = spawnProp('grenade', 'grenade', '', 2, 1, 0, 1, key)!
  const crate = p.mesh as THREE.Mesh,
    g = grenade.mesh as THREE.Mesh
  let crateDisposed = 0,
    grenadeDisposed = 0,
    liftDisposed = 0,
    secretDisposed = 0,
    secretMaterialDisposed = 0
  crate.geometry.addEventListener('dispose', () => crateDisposed++)
  g.geometry.addEventListener('dispose', () => grenadeDisposed++)
  spawnLift({ id: 'lift', x: 4, y: 0, z: 0, size: 2, y1: 4 } as any, key)
  const lift = X.lifts[0].mesh,
    geos = new Set<THREE.BufferGeometry>()
  lift.traverse((o: THREE.Object3D) => {
    if (o instanceof THREE.Mesh) geos.add(o.geometry)
  })
  assert.equal(geos.size, 2, 'the two hazard strips intentionally share one private geometry')
  for (const geo of geos) geo.addEventListener('dispose', () => liftDisposed++)
  spawnSecret({ id: 'secret', x: 8, y: 0, z: 0, w: 2, h: 2, ry: 0, floor: true } as any, key)
  const secret = secrets.find((s) => s.key === key)!.mesh
  secret.geometry.addEventListener('dispose', () => secretDisposed++)
  ;(secret.material as THREE.Material).addEventListener('dispose', () => secretMaterialDisposed++)
  // Ordinary removal, including duplicate calls, must not dispose shared straps.
  removeProp(p)
  removeProp(p)
  assert.equal(crateDisposed, 1)
  despawnChunk(key)
  despawnChunk(key)
  assert.equal(grenadeDisposed, 1)
  assert.equal(liftDisposed, 2)
  assert.equal(secretDisposed, 1)
  assert.equal(secretMaterialDisposed, 1)
  assert.equal(sharedDisposed, 0, 'cached primitives/materials remain owned by their caches')
  assert.equal(X.scene.children.length, 0)
  assert.equal(X.props.length, 0)
  assert.equal(X.lifts.length, 0)
  assert.ok(!secrets.some((s) => s.key === key))
  assert.equal(X.phys.owners.size, 1, 'only player collider remains')
}
// Unmarked geometry may be shared by unrelated assemblies and MUST NOT be freed.
const shared = new THREE.Mesh(BOX, mat('metal'))
const group = new THREE.Group()
group.add(shared)
disposeAssembly(group)
assert.equal(sharedDisposed, 0)
const cargo = routineCargo(),
  otherCargo = routineCargo()
let cargoDisposed = 0
;(cargo as THREE.Mesh).geometry.addEventListener('dispose', () => cargoDisposed++)
disposeAssembly(cargo)
assert.equal(cargoDisposed, 0, 'cached routine cargo clones are not private spawned props')
assert.equal((cargo as THREE.Mesh).geometry, (otherCargo as THREE.Mesh).geometry)
X.phys.world.free()
console.log(
  'INSTANCE RESOURCES OK: repeated chunk unload, private crates/grenades/lifts/secrets disposed once, shared geometry/material caches untouched',
)
