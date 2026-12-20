import assert from 'node:assert/strict'
import { createLevelEditorRecoveryStore, decodeRecoverySnapshot, encodeRecoverySnapshot, isEditorRecoverySnapshot } from '../tools/level-editor-recovery'

const document = {
  version: 1 as const,
  name: 'recovery-room',
  spawn: [0, 0, 0] as [number, number, number],
  objects: [{ id: 'wall', name: 'Wall', model: 'box' as const, position: [0, 1, 0] as [number, number, number], rotation: [0, 0, 0] as [number, number, number], scale: [4, 2, 0.2] as [number, number, number] }],
}
const snapshot = {
  schemaVersion: 1 as const,
  savedAt: 100,
  mode: 'level' as const,
  workspaceMode: 'level' as const,
  activeLevelName: 'recovery-room',
  workingName: 'recovery-room',
  document,
  levelDocument: document,
  levelWorkingName: 'recovery-room',
  levelView: {
    selectedId: 'wall', selectedQuestId: null, selectedMaterialId: null, isolatedObjectId: null,
    activeTool: 'translate' as const, cameraPosition: [5, 6, 7] as [number, number, number], cameraTarget: [0, 0, 0] as [number, number, number],
  },
  dirty: true,
  levelDirty: true,
  selectedId: 'wall', selectedQuestId: null, selectedMaterialId: null, isolatedObjectId: null,
  selectedAsset: 'box', assetSearch: 'wall', assetCategory: 'props', activeTool: 'rotate' as const,
  transformSpace: 'world' as const, snapEnabled: true, translationSnapStep: '0.25', rotationSnapStep: '15',
  cameraPosition: [8, 9, 10] as [number, number, number], cameraTarget: [1, 2, 3] as [number, number, number],
  history: { past: [document], future: [] }, levelHistory: { past: [], future: [] },
}
assert.equal(isEditorRecoverySnapshot(snapshot), true)
const encoded = encodeRecoverySnapshot(snapshot, snapshot.savedAt)
assert.deepEqual(decodeRecoverySnapshot(encoded), snapshot)
assert.throws(() => decodeRecoverySnapshot(encoded.replace('recovery-room', 'tampered')), /повреждён/)
assert.equal(isEditorRecoverySnapshot({ ...snapshot, document: { ...document, version: 2 } }), false)
assert.equal(isEditorRecoverySnapshot({ ...snapshot, cameraPosition: [0, Number.NaN, 0] }), false)

const entries = new Map<string, string>()
const storage = {
  getItem: (key: string) => entries.get(key) ?? null,
  setItem: (key: string, value: string) => { entries.set(key, value) },
  removeItem: (key: string) => { entries.delete(key) },
}
const store = createLevelEditorRecoveryStore(storage)
await store.save(snapshot)
assert.deepEqual(await store.load(), snapshot, 'a durable snapshot round-trips through the available backend')
const emergency = { ...snapshot, savedAt: 101, workingName: 'emergency-recovery' }
store.saveEmergency(emergency)
await store.save(snapshot)
assert.equal((await store.load())?.workingName, 'emergency-recovery', 'a delayed older async write cannot overwrite the newer page-exit checkpoint')
await store.clear()
assert.equal(await store.load(), null)
console.log('level editor versioned recovery snapshot validation and fallback passed')
