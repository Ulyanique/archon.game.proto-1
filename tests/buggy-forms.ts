import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Parts, disposeAssembly } from '../src/engine/assemblies'
import { geometry } from '../src/engine/assemblies/resources'
import { buggyModel } from '../src/engine/vehicles/buggy/model'
import { buggyFront } from '../src/engine/vehicles/buggy/front'
import { buggyWheel } from '../src/engine/vehicles/buggy/wheel'
import { buggyCockpit } from '../src/engine/vehicles/buggy/cockpit'
import { BUGGY, BUGGY_LAYOUT as L } from '../src/engine/vehicles/buggy/config'
import { formedLoft, harnessWebbing } from '../src/engine/vehicles/buggy/formed'

// Exercise reversed and concave section contours, not only a box-shaped fixture.
for (const reverse of [false, true]) {
  const contour = [
    [0, 0],
    [1, 0],
    [1, 0.1],
    [0.1, 0.1],
    [0.1, 1],
    [0, 1],
  ]
  if (reverse) contour.reverse()
  formedLoft(
    `test-concave:${reverse}`,
    [0, 1].map((z) => contour.map(([x, y]) => [x, y, z])),
  )
}
const webbing = harnessWebbing([
  [0, 0, 0],
  [0, 1, 0],
])
webbing.computeBoundingBox()
const size = webbing.boundingBox!.getSize(new THREE.Vector3())
assert.ok(Math.abs(size.x - 0.045) < 1e-6 && Math.abs(size.z - 0.003) < 1e-6, '45 mm wide, 3 mm thick flat restraint')
assert.equal(
  harnessWebbing([
    [0, 0, 0],
    [0, 1, 0],
  ]),
  webbing,
  'webbing source geometry is cached',
)

const p = new Parts(),
  cockpit = buggyCockpit(p)
p.g.updateMatrixWorld(true)
const meshes = p.g.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh)
const shells = meshes.filter((o) => o.name === 'continuous-bucket-back-shell-with-slots')
assert.equal(shells.length, 2)
const probeMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
for (const shell of shells) {
  const probe = new THREE.Mesh(shell.geometry, probeMaterial)
  // Both openings are real holes through the shell, not dark rectangles pasted on it.
  for (const x of [-0.105, 0.105]) {
    const ray = new THREE.Raycaster(new THREE.Vector3(x, 0.644, 0.2), new THREE.Vector3(0, 0, -1), 0, 0.5)
    assert.equal(ray.intersectObject(probe).length, 0, 'open shoulder slot')
    const origin = new THREE.Vector3(shell.position.x + x, 0.6, -0.78)
    const end = new THREE.Vector3(shell.position.x + x, 0.627, -0.725)
    probe.matrixWorld.copy(shell.matrixWorld)
    ray.set(origin, end.clone().sub(origin).normalize())
    ray.far = origin.distanceTo(end)
    assert.equal(ray.intersectObject(probe).length, 0, 'restraint crosses the opening without cutting the shell')
    probe.matrixWorld.identity()
  }
  assert.ok(
    new THREE.Raycaster(new THREE.Vector3(0, 0.644, 0.2), new THREE.Vector3(0, 0, -1)).intersectObject(probe).length > 0,
    'solid bridge between slots',
  )
}
const ray = new THREE.Raycaster()
for (const dx of [-0.045, 0.045]) {
  const eye = new THREE.Vector3(...L.camera.seat),
    target = new THREE.Vector3(L.driverX + dx, 0.61, 0.449)
  ray.set(eye, target.sub(eye).normalize())
  const hit = ray.intersectObject(p.g, true)[0]
  assert.ok(hit?.object.name.startsWith('speedometer-'), `instrument visible from driver eye, first hit ${hit?.object.name}`)
}
assert.deepEqual(cockpit.steeringTilt.position.toArray(), [L.driverX, 0.48, 0.23])
assert.deepEqual(cockpit.speedNeedle.position.toArray(), [L.driverX, 0.59, 0.443])
for (const x of [-L.driverX, L.driverX]) {
  ray.set(new THREE.Vector3(x, 0.25, -0.05), new THREE.Vector3(0, 0, 1))
  ray.far = 0.65
  assert.equal(ray.intersectObject(p.g, true).length, 0, 'clear knee space below the thin dashboard')
}

const model = buggyModel()
for (const wheel of model.wheels) wheel.steer.position.y = -0.27
const envelope = new THREE.Box3().setFromObject(model.group).getSize(new THREE.Vector3())
assert.ok(
  Math.abs(envelope.x - 1.843333) < 0.002 && Math.abs(envelope.y - 1.748059) < 0.002 && Math.abs(envelope.z - 3.47) < 0.003,
  'existing standing envelope retained',
)
// Sample both real tread meshes over bump/rest/droop, both steering locks and
// intermediate angles. This is a geometric sweep fixture, not a continuous route.
const front = new Parts()
buggyFront(front, model.lighting)
front.g.updateMatrixWorld(true)
for (const side of [-1, 1]) {
  ray.set(new THREE.Vector3(side * 0.59, 0.365, 3), new THREE.Vector3(0, 0, -1))
  ray.far = 2
  assert.equal(
    ray.intersectObject(front.g, true)[0]?.object.name,
    'recessed-smoked-lens',
    'front optic is visible through the painted fairing aperture',
  )
}
const skins = front.g.children
  .filter((o) =>
    [
      'folded-front-quarter-and-wheel-brow',
      'pressed-bonnet-with-folded-edges',
      'headlamp-integrated-pocket',
      'headlamp-fairing-with-recessed-aperture',
    ].includes(o.name),
  )
  .map((o) => {
    const source = o as THREE.Mesh,
      probe = new THREE.Mesh(source.geometry, probeMaterial)
    probe.matrixWorld.copy(source.matrixWorld)
    return probe
  })
let configurations = 0,
  minimumClearance = Infinity
for (const side of [-1, 1]) {
  const steer = new THREE.Group(),
    wheel = buggyWheel(side)
  steer.add(wheel)
  for (const length of [BUGGY.restLength - BUGGY.travel, BUGGY.restLength, BUGGY.restLength + BUGGY.travel])
    for (const angle of [-0.95, -0.5, 0, 0.5, 0.95])
      for (const phase of [0, Math.PI / 8]) {
        steer.position.set((side * BUGGY.track) / 2, -length, BUGGY.wheelbase / 2)
        steer.rotation.y = angle
        wheel.rotation.x = phase
        steer.updateMatrixWorld(true)
        wheel.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return
          const positions = o.geometry.attributes.position,
            vertex = new THREE.Vector3()
          for (let i = 0; i < positions.count; i++) {
            vertex.fromBufferAttribute(positions, i).applyMatrix4(o.matrixWorld)
            // All tested body skins are above this local height.
            if (vertex.y < -0.09) continue
            ray.set(vertex, new THREE.Vector3(0, 1, 0))
            ray.far = 2
            for (const skin of skins) {
              const hits = ray
                .intersectObject(skin)
                .map((h) => h.distance)
                .filter((d, i, all) => i === 0 || Math.abs(d - all[i - 1]) > 1e-6)
              assert.equal(
                hits.length % 2,
                0,
                'tyre vertex outside the closed hood/wing/lamp skin at every sampled suspension/steering state',
              )
              if (hits.length) minimumClearance = Math.min(minimumClearance, hits[0])
            }
          }
        })
        configurations++
      }
  disposeAssembly(steer)
}
assert.ok(minimumClearance > 0.02, `sampled vertical tyre-to-skin clearance ${minimumClearance} m`)
disposeAssembly(front.g)
probeMaterial.dispose()

let checked = 0
for (const [key, g] of geometry) {
  if (!key.startsWith('buggy:formed:')) continue
  // Caps have split normals but identical coordinates. Weld only for the topology
  // assertion: every geometric edge must appear twice in opposite directions.
  const pos = g.attributes.position,
    index = g.index!,
    edges = new Map<string, { count: number; balance: number }>()
  const vertex = (i: number) => [pos.getX(i), pos.getY(i), pos.getZ(i)].map((v) => v.toFixed(7)).join(',')
  for (let i = 0; i < index.count; i += 3) {
    const ids = [0, 1, 2].map((j) => index.getX(i + j))
    const v = ids.map((j) => new THREE.Vector3().fromBufferAttribute(pos, j))
    assert.ok(v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).lengthSq() > 1e-18, `${key}: no collapsed triangles`)
    for (let j = 0; j < 3; j++) {
      const a = vertex(ids[j]),
        b = vertex(ids[(j + 1) % 3]),
        forward = a < b,
        k = forward ? `${a}/${b}` : `${b}/${a}`
      const edge = edges.get(k) ?? { count: 0, balance: 0 }
      edge.count++
      edge.balance += forward ? 1 : -1
      edges.set(k, edge)
    }
  }
  for (const edge of edges.values())
    assert.deepEqual(edge, { count: 2, balance: 0 }, `${key}: closed, consistently wound sections and caps`)
  for (const attr of Object.values(g.attributes)) assert.ok(Array.from(attr.array).every(Number.isFinite), `${key}: finite geometry`)
  checked++
}
assert.ok(checked >= 15)
model.dispose()
disposeAssembly(p.g)
disposeAssembly(cockpit.speedNeedle)
console.log(
  `BUGGY FORMS OK: ${configurations} tyre/skin states (${minimumClearance.toFixed(3)} m minimum vertical gap), ${checked} closed lofts, flat restraints, real shoulder slots, instrument visibility, knee space and unchanged envelope`,
)
