import assert from 'node:assert/strict'
import * as THREE from 'three'
import type { LevelObject } from '../src/engine/level-editor/document'
import { assertProceduralModelPatchCompatible, inspectProceduralModelPatch, ProceduralModelPatchConflictError } from '../src/engine/level-editor/source-patch'
import { currentProceduralModelRevision, migrateProceduralModelPatch, UnsupportedProceduralModelRevisionError } from '../src/engine/level-editor/source-patch-migrations'
import { inspectProceduralModelSourceComponents } from '../src/engine/level-editor/model-source'

const source = new THREE.Group()
const body = new THREE.Group(); body.name = 'body-shell'
const nestedSameName = new THREE.Group(); nestedSameName.name = 'body-shell'; body.add(nestedSameName)
body.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#123456', roughness: 0.4, metalness: 0.2 })))
const wheel = new THREE.Group(); wheel.name = 'wheel:0'
source.add(body, wheel)
const part = (id: string, runtimeComponent?: string) => ({ id, name: id, model: 'box', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], ...(runtimeComponent ? { runtimeComponent } : {}) }) as LevelObject
const bodyOverride = part('body', 'body-shell'); bodyOverride.position = [0.25, 0, 0]; bodyOverride.color = '#abcdef'; bodyOverride.roughness = 0.7
const parts = [bodyOverride, part('custom-detail'), part('old-wheel', 'wheel:3')]
const report = inspectProceduralModelPatch(source, 'vehicle:buggy', parts)
assert.deepEqual(report, {
  sourceId: 'vehicle:buggy', matched: ['body-shell'], added: ['custom-detail'], missing: ['wheel:3'], ambiguous: [], duplicateOverrides: [],
  differences: [{ partId: 'body', component: 'body-shell', transform: [{ field: 'position', source: [0, 0, 0], authored: [0.25, 0, 0] }], appearance: [
    { field: 'color', source: ['#123456'], authored: '#abcdef' },
    { field: 'roughness', source: [0.4], authored: 0.7 },
  ] }],
})
assert.throws(() => assertProceduralModelPatchCompatible(report), (error: unknown) => {
  assert.ok(error instanceof ProceduralModelPatchConflictError)
  assert.match(error.message, /unresolved \(removed or renamed\): wheel:3/)
  assert.deepEqual(error.report.missing, ['wheel:3'])
  return true
})
assert.deepEqual(parts.map(({ id, runtimeComponent }) => [id, runtimeComponent]), [
  ['body', 'body-shell'], ['custom-detail', undefined], ['old-wheel', 'wheel:3'],
], 'inspection and conflict reporting never rewrite or discard saved patch data')

const linkedPart = part('linked-paint', 'body-shell'); linkedPart.materialId = 'paint'
const linkedReport = inspectProceduralModelPatch(source, 'vehicle:buggy', [linkedPart], [
  { id: 'paint', name: 'Paint', color: '#123456', roughness: 0.4, metalness: 0.9 },
])
assert.deepEqual(linkedReport.differences[0]?.appearance, [
  { field: 'material', source: ['procedural source'], authored: 'Paint' },
  { field: 'metalness', source: [0.2], authored: 0.9 },
], 'shared material diffs show values against current procedural materials without reporting unchanged properties')

const legacyAnchor = part('legacy-wheel', 'wheel:0')
const migrated = migrateProceduralModelPatch('vehicle:buggy', undefined, [legacyAnchor])
assert.equal(currentProceduralModelRevision('vehicle:buggy'), 2)
assert.deepEqual(migrated, { sourceId: 'vehicle:buggy', fromRevision: 0, revision: 2, parts: [legacyAnchor], renamedAnchors: [] }, 'legacy source refs pass through the explicit identity migration and preserve unaffected component IDs')
assert.notEqual(migrated.parts[0], legacyAnchor, 'migration returns an independent patch document')
const oldNeedle = part('needle', 'speed-needle')
const renamedNeedle = migrateProceduralModelPatch('vehicle:buggy', 1, [oldNeedle])
assert.deepEqual(renamedNeedle.parts.map(({ runtimeComponent }) => runtimeComponent), ['speedometer-needle'])
assert.deepEqual(renamedNeedle.renamedAnchors, [{ from: 'speed-needle', to: 'speedometer-needle' }], 'revisioned topology migrations explicitly rename stable component anchors')
assert.equal(oldNeedle.runtimeComponent, 'speed-needle', 'migration never mutates the saved patch')
assert.deepEqual(inspectProceduralModelSourceComponents('vehicle:buggy', ['body-shell', 'speed-needle']), {
  sourceId: 'vehicle:buggy', missing: ['lighting', 'cockpit', 'steering-wheel', 'speedometer-needle', 'wheel:0', 'wheel:1', 'wheel:2', 'wheel:3', 'suspension:0', 'suspension:1', 'suspension:2', 'suspension:3'],
  unregistered: ['speed-needle'], duplicate: [],
}, 'a generator rename without its manifest/revision migration is detected as stale and unregistered topology')
assert.throws(() => migrateProceduralModelPatch('vehicle:buggy', 3, [legacyAnchor]), UnsupportedProceduralModelRevisionError, 'future source revisions fail closed instead of silently applying old anchors')
assert.equal(legacyAnchor.runtimeComponent, 'wheel:0', 'revision checks never mutate the stored source patch')

const ambiguousSource = new THREE.Group()
const duplicateA = new THREE.Group(); duplicateA.name = 'chassis'
const duplicateB = new THREE.Group(); duplicateB.name = 'chassis'
ambiguousSource.add(duplicateA, duplicateB)
const ambiguous = inspectProceduralModelPatch(ambiguousSource, 'vehicle:buggy', [part('frame', 'chassis')])
assert.deepEqual(ambiguous.ambiguous, ['chassis'])
assert.throws(() => assertProceduralModelPatchCompatible(ambiguous), /ambiguous: chassis/)
const duplicate = inspectProceduralModelPatch(source, 'vehicle:buggy', [part('shell-a', 'body-shell'), part('shell-b', 'body-shell')])
assert.deepEqual(duplicate.duplicateOverrides, ['body-shell'], 'duplicate post-migration overrides are caught before they can race to set component transforms')
assert.throws(() => assertProceduralModelPatchCompatible(duplicate), /multiple overrides: body-shell/)
console.log('procedural model source patch compatibility and non-destructive conflict reporting passed')
