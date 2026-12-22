import assert from 'node:assert/strict'
import { runtimeAssetPlacement } from '../tools/level-editor-runtime-placement'
import { isLevelDocument } from '../src/engine/level-editor/document'

function placement(asset: string) {
  const result = runtimeAssetPlacement(asset)
  assert.ok(result, `${asset} is placeable`)
  assert.equal(isLevelDocument({
    version: 1, name: 'runtime-placement-test', spawn: [0, 0, 0],
    objects: [{ id: 'runtime-asset', name: asset, model: result.model, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], behavior: result.behavior }],
  }), true, `${asset} maps to a valid serializable game object`)
  return result
}

assert.deepEqual(placement('actor:raider')?.behavior, { kind: 'enemy', id: 'raider', scale: 1 })
assert.equal(placement('npc:kira')?.behavior.kind, 'npc')
assert.deepEqual(placement('weapon:w_pistol')?.behavior, { kind: 'pickup', id: 'w_pistol', amount: 1 })
assert.deepEqual(placement('device:generator')?.behavior, { kind: 'device', id: 'generator', scale: 1 })
assert.deepEqual(placement('prop:barrel:fuel')?.behavior, { kind: 'prop', id: 'barrel', variant: 'fuel', scale: 1 })
assert.deepEqual(placement('prop:crate:mil')?.behavior, { kind: 'prop', id: 'crate', variant: 'mil', scale: 1 })
assert.equal(placement('prop:pickup:medicine')?.behavior.kind, 'pickup')
assert.deepEqual(placement('prop:lift-gate')?.behavior, { kind: 'door', id: 'hinged', width: 3, height: 3, doorMode: 'up', doorVariant: 'interior', defaultOpen: false })
assert.equal(runtimeAssetPlacement('furniture:table'), null, 'runtime-only furniture remains preview-only until it has a serializable level representation')
assert.equal(runtimeAssetPlacement('vehicle:buggy'), null, 'vehicles use their authored assembly workflow rather than an actor approximation')
assert.equal(runtimeAssetPlacement('actor:unknown'), null)
console.log('runtime asset placement catalogue mappings passed')
