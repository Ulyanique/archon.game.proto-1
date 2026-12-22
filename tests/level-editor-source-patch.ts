import assert from 'node:assert/strict'
import * as THREE from 'three'
import type { LevelObject } from '../src/engine/level-editor/document'
import { assertProceduralModelPatchCompatible, inspectProceduralModelPatch, ProceduralModelPatchConflictError } from '../src/engine/level-editor/source-patch'

const source = new THREE.Group()
const body = new THREE.Group(); body.name = 'body-shell'
const wheel = new THREE.Group(); wheel.name = 'wheel:0'
source.add(body, wheel)
const part = (id: string, runtimeComponent?: string) => ({ id, name: id, model: 'box', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], ...(runtimeComponent ? { runtimeComponent } : {}) }) as LevelObject
const parts = [part('body', 'body-shell'), part('custom-detail'), part('old-wheel', 'wheel:3')]
const report = inspectProceduralModelPatch(source, 'vehicle:buggy', parts)
assert.deepEqual(report, {
  sourceId: 'vehicle:buggy', matched: ['body-shell'], added: ['custom-detail'], missing: ['wheel:3'], ambiguous: [],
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

const ambiguousSource = new THREE.Group()
const duplicateA = new THREE.Group(); duplicateA.name = 'chassis'
const duplicateB = new THREE.Group(); duplicateB.name = 'chassis'
ambiguousSource.add(duplicateA, duplicateB)
const ambiguous = inspectProceduralModelPatch(ambiguousSource, 'vehicle:buggy', [part('frame', 'chassis')])
assert.deepEqual(ambiguous.ambiguous, ['chassis'])
assert.throws(() => assertProceduralModelPatchCompatible(ambiguous), /ambiguous: chassis/)
console.log('procedural model source patch compatibility and non-destructive conflict reporting passed')
