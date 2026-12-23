import assert from 'node:assert/strict'
import { isLevelDocument, type LevelBehavior, type LevelLogicNodeType } from '../src/engine/level-editor/document'
import { createDefaultBlueprintNode, createLegacyTriggerGraph, hasReachableBlueprintAction } from '../src/engine/level-editor/blueprint-graph'

const legacy: LevelBehavior = { kind: 'trigger', id: 'message', text: 'Power restored', requiresFlag: 'generator_online' }
const migrated = createLegacyTriggerGraph(legacy)
assert.deepEqual(migrated.nodes.map((node) => node.type), ['event.proximity', 'condition.flag', 'action.message'])
assert.deepEqual(migrated.links.map((link) => [link.from, link.to, link.output ?? 'exec']), [['event_1', 'condition_1', 'exec'], ['condition_1', 'message_1', 'true']])
assert.equal(migrated.nodes[2]?.text, 'Power restored')
assert.equal(hasReachableBlueprintAction(migrated), true, 'trigger graph has a connected gameplay action')
assert.equal(hasReachableBlueprintAction({ ...migrated, links: [] }), false, 'disconnected actions are not counted as executable')
assert.equal(legacy.requiresFlag, 'generator_online', 'graph conversion does not mutate the legacy behavior')

const legacyEffects: LevelBehavior = { kind: 'trigger', id: 'effects', effects: [{ t: 'msg', text: 'Open' }] }
const effectsGraph = createLegacyTriggerGraph(legacyEffects)
const copiedEffects = effectsGraph.nodes.find((node) => node.type === 'action.effects')
assert.ok(copiedEffects?.type === 'action.effects')
assert.notEqual(copiedEffects.effects, legacyEffects.effects)

const cases: Array<[string, LevelBehavior, string]> = [
  ['heal', { kind: 'trigger', id: 'heal' }, 'action.heal'],
  ['flag', { kind: 'trigger', id: 'set_flag', flag: 'door_open' }, 'action.setFlag'],
  ['quest', { kind: 'trigger', id: 'quest_stage', target: 'arrival', stage: 'entered' }, 'action.questStage'],
  ['terminal', { kind: 'trigger', id: 'terminal', target: 'relay' }, 'action.terminal'],
]
for (const [id, behavior, expected] of cases) {
  const graph = createLegacyTriggerGraph(behavior)
  assert.equal(graph.nodes.at(-1)?.type, expected, id)
  assert.equal(graph.links.length, graph.nodes.length - 1, `${id} has a sequential path`)
}

const nodeTypes: LevelLogicNodeType[] = ['event.proximity', 'condition.flag', 'action.message', 'action.heal', 'action.setFlag', 'action.questStage', 'action.effects', 'action.terminal']
for (const [index, type] of nodeTypes.entries()) {
  const node = createDefaultBlueprintNode(type, index, { questId: 'arrival', questStage: 'entered', terminalId: 'relay' })
  assert.equal(node.type, type)
  assert.deepEqual(node.position, [90 + (index % 3) * 280, 90 + Math.floor(index / 3) * 210])
  assert.match(node.id, /_\d+$/)
}
assert.deepEqual(createDefaultBlueprintNode('action.questStage', 0, { questId: 'arrival', questStage: 'entered' }), {
  id: 'questStage_1', type: 'action.questStage', position: [90, 90], target: 'arrival', stage: 'entered',
})
assert.equal(createDefaultBlueprintNode('action.terminal', 0, { terminalId: 'relay' }).target, 'relay')
assert.throws(() => createLegacyTriggerGraph({ kind: 'enemy', id: 'raider' }), TypeError)

const migratedDoc = {
  version: 1, name: 'blueprint-migration', spawn: [0, 0, 0],
  objects: [{ id: 'trigger-1', name: 'Power trigger', model: 'sphere', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], behavior: { kind: 'trigger', id: 'message', graph: migrated } }],
}
assert.equal(isLevelDocument(migratedDoc), true)

console.log('level editor Blueprint graph domain helpers passed')
