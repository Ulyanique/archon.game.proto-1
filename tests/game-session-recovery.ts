import assert from 'node:assert/strict'
import { deleteSave, readSave, writeSave } from '../src/engine/saves'
import { setGameRecoveryActive, isGameRecoveryActive, writeEmergencyGameSave } from '../src/engine/saves/session-recovery'
import { resetDbConnection } from '../src/engine/saves/storage'

const globals = globalThis as any
const previousIndexedDb = globals.indexedDB
const previousStorage = globals.localStorage
const entries = new Map<string, string>()
globals.indexedDB = undefined
globals.localStorage = {
  getItem: (key: string) => entries.get(key) ?? null,
  setItem: (key: string, value: string) => { entries.set(key, String(value)) },
  removeItem: (key: string) => { entries.delete(key) },
  clear: () => entries.clear(),
  key: (index: number) => [...entries.keys()][index] ?? null,
  get length() { return entries.size },
} as Storage

try {
  resetDbConnection()
  setGameRecoveryActive(true)
  assert.equal(isGameRecoveryActive(), true, 'active gameplay session has a durable recovery marker')

  const older = { character: { level: 2 }, hp: 81, pos: { x: 3, y: 0, z: 7, yaw: 1, pitch: 0 } }
  const durable = { character: { level: 3 }, hp: 74, pos: { x: 20, y: 1, z: 9, yaw: 1.5, pitch: 0 } }
  const latest = { character: { level: 4 }, hp: 67, pos: { x: 40, y: 2, z: -8, yaw: 2, pitch: -0.1 } }
  await writeSave('recovery', older, 'first regular checkpoint')
  await writeSave('recovery', durable, 'latest regular checkpoint')
  writeEmergencyGameSave(latest, 'page-exit checkpoint', undefined, Date.now() + 10_000)

  const recovered = await readSave('recovery')
  assert.equal(recovered?.data.hp, 67, 'the newer synchronous page-exit checkpoint wins over an older queued database write')
  assert.equal(recovered?.data.pos.x, 40)
  assert.equal(recovered?.restoredFromEmergency, true)

  const emergencyKey = [...entries.keys()].find((key) => key.includes('emergency'))!
  const invalid = JSON.parse(entries.get(emergencyKey)!)
  invalid.sum = 'bad-checksum'
  entries.set(emergencyKey, JSON.stringify(invalid))
  const fallback = await readSave('recovery')
  assert.equal(fallback?.data.hp, 74, 'a corrupt emergency record falls back to the latest intact durable checkpoint')

  const primaryKey = 'archon.save.recovery'
  const primary = JSON.parse(entries.get(primaryKey)!)
  primary.sum = 'corrupt-primary'
  entries.set(primaryKey, JSON.stringify(primary))
  const backup = await readSave('recovery')
  assert.equal(backup?.data.hp, 81, 'a damaged primary and emergency record fall back to the intact backup slot')
  assert.equal(backup?.restoredFromBackup, true)

  setGameRecoveryActive(false)
  assert.equal(isGameRecoveryActive(), false, 'intentional return to title clears the resume marker')
  await deleteSave('recovery')
  assert.equal(await readSave('recovery'), null)
  console.log('game recovery marker, checksummed emergency checkpoint, newest-snapshot selection and cleanup passed')
} finally {
  resetDbConnection()
  globals.indexedDB = previousIndexedDb
  globals.localStorage = previousStorage
}
