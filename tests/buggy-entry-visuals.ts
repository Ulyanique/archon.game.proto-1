import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { buggyModel } from '../src/engine/vehicles/buggy/model'
import { buggyWheel } from '../src/engine/vehicles/buggy/wheel'
import { BUGGY } from '../src/engine/vehicles/buggy/config'
import { disposeAssembly } from '../src/engine/assemblies'
import { geometry } from '../src/engine/assemblies/resources'
import { liftGateMesh } from '../src/engine/models/props/lift-gate'
import { B } from '../src/engine/sites/builder'
import { buildHub } from '../src/engine/sites/hub'
import { mulberry } from '../src/engine/noise'
import { siteForCell } from '../src/engine/terrain'
import { createHubContext } from '../src/engine/hub-upgrade/context'
import { upgradeLegacy } from '../src/engine/hub-upgrade/legacy'
import { upgradeBuildings } from '../src/engine/hub-upgrade/buildings'
import { upgradeInteriors } from '../src/engine/hub-upgrade/interiors'
import { upgradeLandscape } from '../src/engine/hub-upgrade/landscape'
import { upgradeEntrance } from '../src/engine/hub-upgrade/entrance'

// Check every rendered vertex, including corners of the spinning tread blocks.
for (const side of [-1, 1]) {
  const wheel = buggyWheel(side)
  wheel.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const pos = o.geometry.attributes.position
    for (let i = 0; i < pos.count; i++) {
      assert.ok(Math.hypot(pos.getY(i), pos.getZ(i)) <= BUGGY.wheelRadius + 0.0001, 'lugs stay in the contact radius')
      assert.ok(Math.abs(pos.getX(i)) <= BUGGY.wheelWidth / 2 + 0.018, 'only hub/fasteners protrude past sidewall')
    }
  })
  disposeAssembly(wheel)
}
const model = buggyModel()
assert.ok(model.lighting.front.color.getHSL({ h: 0, s: 0, l: 0 }).l < 0.15, 'off lens is not a white painted disc')
assert.equal(model.lighting.front.emissiveIntensity, 0)
assert.equal(model.wheels.length, 4)
const gate = liftGateMesh(11, 3.2)
const bounds = new THREE.Box3().setFromObject(gate)
assert.ok(Math.abs(bounds.min.y) < 1e-6 && Math.abs(bounds.max.y - 3.2) < 1e-6)
assert.ok(bounds.max.z <= 0.22 && bounds.min.z >= -0.22, 'leaf fits existing collider depth')
assert.ok(bounds.max.x <= 5.54 && bounds.min.x >= -5.54, 'only guide rollers reach into the channels')
assert.equal(gate.children.length, 4, 'frame/infill/ribs/warning strip are material-batched')
let own = 0,
  shared = 0,
  released = 0
for (const g of geometry.values()) g.addEventListener('dispose', () => shared++)
for (const root of [model.group, gate])
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && o.userData.ownedAssemblyGeometry) {
      own++
      o.geometry.addEventListener('dispose', () => released++)
    }
  })
model.dispose()
disposeAssembly(gate)
assert.equal(released, own, 'every merged geometry is released exactly once')
assert.equal(shared, 0, 'cached source primitives survive instance disposal')

// Build the previous upgrade stages, then verify ONLY the named visual changes.
const b = new B(siteForCell(0, 0)!, mulberry(1927))
buildHub(b)
const ctx = createHubContext(b.specs, b.hubShells)
upgradeLegacy(ctx)
upgradeBuildings(ctx)
upgradeInteriors(ctx)
upgradeLandscape(ctx)
const before = structuredClone(ctx.out),
  serial = ctx.serial
upgradeEntrance(ctx)
assert.equal(ctx.serial, serial, 'new namespace must not consume hub:detail IDs')
const previousIds = before.map((s) => s.id)
assert.deepEqual(
  ctx.out.slice(0, before.length).map((s) => s.id),
  previousIds,
)
assert.equal(new Set(ctx.out.map((s) => s.id)).size, ctx.out.length)
for (const [i, old] of before.entries()) {
  const now = ctx.out[i]
  if (old.k === 'kit' && old.kind === 'sign-gate') {
    assert.deepEqual(now, { ...old, z: 50.72 })
  } else if (old.k === 'box' && old.z === 50 && old.y === 4.35 && Math.abs(old.x) === 5.9) {
    assert.deepEqual(now, { ...old, sx: 0.7 })
    assert.equal(old.solid, false)
  } else if (old.k === 'box' && old.x === 0 && old.z === 50 && [3.6, 4.15, 4.5].includes(old.y)) {
    assert.deepEqual(now, { ...old, z: 50.5, sz: old.y === 4.5 ? 0.32 : 0.28 })
    assert.equal(old.solid, false)
  } else assert.deepEqual(now, old, `unchanged pre-existing spec ${old.id}`)
}
for (const added of ctx.out.slice(before.length)) {
  assert.ok(added.id.startsWith('hub:entrance:') && added.k === 'box' && added.solid === false)
}
const guide = ctx.out.find((s) => s.id.startsWith('hub:entrance:') && s.sy === 6.5)!
assert.ok(guide.y - guide.sy / 2 <= 0.3)
assert.ok(guide.y + guide.sy / 2 >= 6.3, 'guides cover rollers at the full lift height')
for (const s of ctx.out) {
  if (s.k !== 'box' || s.hidden || Math.abs(s.z - 50) > 1 || s.y + s.sy / 2 < 0.05) continue
  // Old footing blocks already occupy the outer 0.2 m of each nominal jamb.
  // Check the usable lane, not the welded/embedded edges at the foundations.
  const crossesCore = s.x - s.sx / 2 < 5.2 && s.x + s.sx / 2 > -5.2
  const crossesTravel = s.y - s.sy / 2 < 6.3 && s.y + s.sy / 2 > 0
  if (crossesCore && crossesTravel)
    assert.ok(s.z - s.sz / 2 >= 50.22 || s.z + s.sz / 2 <= 49.78, `fixed part outside moving leaf: ${JSON.stringify(s)}`)
}
console.log(`BUGGY/ENTRY VISUALS OK: radius/envelope, ${own} owned geometries released, hub IDs/colliders preserved, full-height guides`)
