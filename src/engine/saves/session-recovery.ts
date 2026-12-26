import { fnv } from './checksum'
import { parseSceneSlotKey, sceneRecoverySlotKey, normalizeSceneId } from '../scene/save-state'
import { SAVE_VERSION } from './types'

export const GAME_RECOVERY_SLOT = 'recovery'
const ACTIVE_SESSION_KEY = 'archon.game.recovery.active.v1'
const EMERGENCY_SAVE_KEY = 'archon.game.recovery.emergency.v1'
const EMERGENCY_SCENE_PREFIX = 'archon.scene.recovery.emergency.'

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export type EmergencySaveRecord = {
  slot: string
  json: string
  sum: string
  ts: number
  label: string
  level: number
}

function browserStorage(): StorageLike | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}

export function setGameRecoveryActive(active: boolean, storage: StorageLike | null = browserStorage()): void {
  if (!storage) return
  try {
    if (active) storage.setItem(ACTIVE_SESSION_KEY, 'true')
    else storage.removeItem(ACTIVE_SESSION_KEY)
  } catch { /* do not interrupt gameplay when browser storage is unavailable */ }
}

export function isGameRecoveryActive(storage: StorageLike | null = browserStorage()): boolean {
  if (!storage) return false
  try { return storage.getItem(ACTIVE_SESSION_KEY) === 'true' } catch { return false }
}

function makeEmergencyRecord(slot: string, data: unknown, label: string, now: number): EmergencySaveRecord {
  const payload = JSON.stringify({ ...(data as Record<string, unknown>), v: SAVE_VERSION })
  return {
    slot,
    json: payload,
    sum: fnv(payload),
    ts: now,
    label,
    level: Number((data as { character?: { level?: number } }).character?.level) || 1,
  }
}

function parseEmergencyRecord(raw: string | null, expectedSlot: string): EmergencySaveRecord | null {
  if (!raw) return null
  try {
    const record = JSON.parse(raw) as Partial<EmergencySaveRecord>
    if (record.slot !== expectedSlot || typeof record.json !== 'string' || typeof record.sum !== 'string' ||
      typeof record.ts !== 'number' || !Number.isFinite(record.ts) || typeof record.label !== 'string' ||
      typeof record.level !== 'number' || !Number.isFinite(record.level) || fnv(record.json) !== record.sum) return null
    return record as EmergencySaveRecord
  } catch { return null }
}

export function writeEmergencyGameSave(data: unknown, label: string, storage: StorageLike | null = browserStorage(), now = Date.now()): void {
  if (!storage) throw new Error('Аварийное хранилище недоступно')
  storage.setItem(EMERGENCY_SAVE_KEY, JSON.stringify(makeEmergencyRecord(GAME_RECOVERY_SLOT, data, label, now)))
}

export function readEmergencyGameSave(storage: StorageLike | null = browserStorage()): EmergencySaveRecord | null {
  if (!storage) return null
  try { return parseEmergencyRecord(storage.getItem(EMERGENCY_SAVE_KEY), GAME_RECOVERY_SLOT) } catch { return null }
}

export function clearEmergencyGameSave(storage: StorageLike | null = browserStorage()): void {
  try { storage?.removeItem(EMERGENCY_SAVE_KEY) } catch { /* ignore unavailable recovery storage */ }
}

function emergencySceneKey(sceneId: string): string {
  return `${EMERGENCY_SCENE_PREFIX}${normalizeSceneId(sceneId)}.v1`
}

export function writeEmergencySceneSave(sceneId: string, data: unknown, label: string, storage: StorageLike | null = browserStorage(), now = Date.now()): void {
  if (!storage) throw new Error('Аварийное хранилище недоступно')
  const slot = sceneRecoverySlotKey(sceneId)
  storage.setItem(emergencySceneKey(sceneId), JSON.stringify(makeEmergencyRecord(slot, data, label, now)))
}

export function readEmergencySceneSave(sceneId: string, storage: StorageLike | null = browserStorage()): EmergencySaveRecord | null {
  if (!storage) return null
  try { return parseEmergencyRecord(storage.getItem(emergencySceneKey(sceneId)), sceneRecoverySlotKey(sceneId)) } catch { return null }
}

export function clearEmergencySceneSave(sceneId: string, storage: StorageLike | null = browserStorage()): void {
  try { storage?.removeItem(emergencySceneKey(sceneId)) } catch { /* ignore unavailable recovery storage */ }
}

export function readEmergencyForSlot(slot: string, storage: StorageLike | null = browserStorage()): EmergencySaveRecord | null {
  if (slot === GAME_RECOVERY_SLOT) return readEmergencyGameSave(storage)
  const parsed = parseSceneSlotKey(slot)
  if (parsed && parsed.slot === GAME_RECOVERY_SLOT) return readEmergencySceneSave(parsed.sceneId, storage)
  return null
}

export function clearEmergencyForSlot(slot: string, storage: StorageLike | null = browserStorage()): void {
  if (slot === GAME_RECOVERY_SLOT) { clearEmergencyGameSave(storage); return }
  const parsed = parseSceneSlotKey(slot)
  if (parsed && parsed.slot === GAME_RECOVERY_SLOT) clearEmergencySceneSave(parsed.sceneId, storage)
}
