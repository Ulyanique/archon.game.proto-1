import { fnv } from './checksum'
import { SAVE_VERSION } from './types'

export const GAME_RECOVERY_SLOT = 'recovery'
const ACTIVE_SESSION_KEY = 'archon.game.recovery.active.v1'
const EMERGENCY_SAVE_KEY = 'archon.game.recovery.emergency.v1'

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export type EmergencySaveRecord = {
  slot: typeof GAME_RECOVERY_SLOT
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

export function writeEmergencyGameSave(data: unknown, label: string, storage: StorageLike | null = browserStorage(), now = Date.now()): void {
  if (!storage) throw new Error('Аварийное хранилище недоступно')
  const payload = JSON.stringify({ ...(data as Record<string, unknown>), v: SAVE_VERSION })
  const record: EmergencySaveRecord = {
    slot: GAME_RECOVERY_SLOT,
    json: payload,
    sum: fnv(payload),
    ts: now,
    label,
    level: Number((data as { character?: { level?: number } }).character?.level) || 1,
  }
  storage.setItem(EMERGENCY_SAVE_KEY, JSON.stringify(record))
}

export function readEmergencyGameSave(storage: StorageLike | null = browserStorage()): EmergencySaveRecord | null {
  if (!storage) return null
  try {
    const raw = storage.getItem(EMERGENCY_SAVE_KEY)
    if (!raw) return null
    const record = JSON.parse(raw) as Partial<EmergencySaveRecord>
    if (record.slot !== GAME_RECOVERY_SLOT || typeof record.json !== 'string' || typeof record.sum !== 'string' ||
      typeof record.ts !== 'number' || !Number.isFinite(record.ts) || typeof record.label !== 'string' ||
      typeof record.level !== 'number' || !Number.isFinite(record.level) || fnv(record.json) !== record.sum) return null
    return record as EmergencySaveRecord
  } catch { return null }
}

export function clearEmergencyGameSave(storage: StorageLike | null = browserStorage()): void {
  try { storage?.removeItem(EMERGENCY_SAVE_KEY) } catch { /* ignore unavailable recovery storage */ }
}
