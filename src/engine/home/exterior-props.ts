import { Parts, batchStaticAssembly } from '../assemblies'
import { label } from '../assemblies/label'
import { enamel } from '../assemblies/resources'
import { X } from '../ctx'
import { objs } from '../interact/registry'
import { mat } from '../materials'

function finish(p: Parts, name: string, x: number, y: number, z: number, ry = 0) {
  batchStaticAssembly(p.g)
  p.g.position.set(x, y, z)
  p.g.rotation.y = ry
  p.g.name = name
  return p.g
}

function buildEntryThreshold() {
  const p = new Parts()
  const steel = mat('metal')
  const dark = mat('dark')
  p.box('porch-slab', mat('concrete2'), [3.2, 0.22, 1.48], [0, 0.11, 0])
  p.box('threshold', steel, [1.48, 0.035, 0.2], [0, 0.235, -0.58])
  // Recessed boot-cleaning grate with individual bars.
  p.box('boot-grate-frame', dark, [0.84, 0.035, 0.48], [0, 0.245, 0.3])
  for (let x = -0.36; x <= 0.36; x += 0.09) p.box('boot-grate-bar', steel, [0.025, 0.035, 0.44], [x, 0.27, 0.3])
  for (const x of [-1.32, 1.32]) {
    for (const z of [-0.48, 0.52]) p.box('porch-handrail-post', steel, [0.045, 0.86, 0.045], [x, 0.62, z])
    p.beam('porch-handrail', steel, [x, 1.03, -0.48], [x, 1.03, 0.52], 0.035)
  }
  p.box('porch-ceiling-lamp-housing', dark, [0.42, 0.11, 0.2], [0, 2.79, -0.36])
  p.box('porch-ceiling-lamp-glass', mat('glass'), [0.34, 0.035, 0.14], [0, 2.72, -0.36])
  return finish(p, 'res:exterior:porch', -24, 0, 31.55)
}

function buildHouseNumber() {
  const p = new Parts()
  p.box('house-number-backing', mat('dark'), [1.08, 0.52, 0.045], [0, 0, 0])
  p.box('house-number-enamel', enamel, [1.0, 0.44, 0.028], [0, 0, 0.03])
  p.box('house-number-title', label('КОРПУС 2'), [0.82, 0.15, 0.012], [0, 0.11, 0.05])
  p.box('house-number-subtitle', label('ПОДЪЕЗД 1 · КВ. 1–3'), [0.88, 0.11, 0.012], [0, -0.12, 0.05])
  return finish(p, 'res:exterior:house-sign', -22.25, 2.35, 31.22)
}

function buildSupplyCabinet() {
  const p = new Parts()
  const steel = mat('metal')
  const dark = mat('dark')
  p.round('input-cabinet', enamel, [0.5, 0.74, 0.2], [0, 0.39, 0], 0.025)
  p.box('cabinet-door', steel, [0.43, 0.65, 0.018], [0, 0.39, 0.112])
  p.box('cabinet-warning', label('ВВОД · 380 В'), [0.32, 0.075, 0.01], [0, 0.58, 0.126])
  p.box('cabinet-handle', dark, [0.022, 0.16, 0.024], [0.16, 0.39, 0.13])
  p.cylinder('cabinet-lock', dark, 0.014, 0.018, [-0.14, 0.39, 0.13], [Math.PI / 2, 0, 0])
  p.beam('service-conduit', steel, [0.15, 0.75, 0.02], [0.15, 2.62, 0.02], 0.022)
  p.beam('grounding-downlead', dark, [-0.22, 0.03, 0.12], [-0.22, 1.0, 0.12], 0.014)
  p.beam('grounding-bond', steel, [-0.22, 0.05, 0.12], [0.18, 0.05, 0.12], 0.014)
  p.beam('wall-entry-elbow', steel, [0.15, 2.62, 0.02], [0.15, 2.84, -0.14], 0.022)
  return finish(p, 'res:exterior:input-cabinet', -28.4, 0, 31.24)
}

function buildYardBench() {
  const p = new Parts()
  const wood = mat('wood')
  const steel = mat('metal')
  for (let i = 0; i < 4; i++) p.box('bench-seat-slat', wood, [1.3, 0.07, 0.095], [0, 0.48, (i - 1.5) * 0.1])
  for (const x of [-0.48, 0.48]) {
    p.box('bench-leg', steel, [0.07, 0.47, 0.38], [x, 0.23, 0])
    p.box('bench-back-upright', steel, [0.055, 0.76, 0.055], [x, 0.78, -0.16])
  }
  for (let i = 0; i < 3; i++) p.box('bench-back-slat', wood, [1.18, 0.11, 0.055], [0, 0.78 + i * 0.15, -0.16])
  return finish(p, 'res:exterior:yard-bench', -19.55, 0, 31.65, Math.PI)
}

function buildUrn() {
  const p = new Parts()
  const steel = mat('metal')
  const dark = mat('dark')
  p.cylinder('urn-body', steel, 0.19, 0.58, [0, 0.31, 0])
  p.cylinder('urn-rim', dark, 0.205, 0.055, [0, 0.61, 0])
  p.cylinder('urn-opening', mat('dark'), 0.13, 0.018, [0, 0.644, 0])
  p.box('urn-label', label('МУСОР'), [0.18, 0.045, 0.01], [0, 0.33, 0.19])
  return finish(p, 'res:exterior:yard-urn', -18.35, 0, 32.15)
}

/** Outdoor details for the southern entrance of residential building 2. */
export function spawnResidentialExterior(cx: number, cz: number, key: string) {
  if (cx !== Math.floor(-24 / 64) || cz !== Math.floor(26 / 64)) return
  const O = objs(key)
  if (X.scene.getObjectByName('res:exterior:porch')) return
  for (const mesh of [buildEntryThreshold(), buildHouseNumber(), buildSupplyCabinet(), buildYardBench(), buildUrn()]) {
    X.scene.add(mesh)
    O.meshes.push(mesh)
  }
  O.cols.push(X.phys.staticBox(-24, 0.12, 31.55, 1.6, 0.12, 0.74, 0, { kind: 'static', surface: 'concrete' }))
  O.cols.push(X.phys.staticBox(-19.55, 0.24, 31.65, 0.68, 0.24, 0.2, Math.PI, { kind: 'static', surface: 'wood' }))
}
