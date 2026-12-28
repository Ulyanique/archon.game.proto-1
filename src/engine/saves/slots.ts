import { fnv } from './checksum'
import { migrate } from './migration'
import { isQuotaError, rawDelUnlocked, rawGet, rawListSlots, rawPutUnlocked, SaveQuotaError, withSaveSlotLock } from './storage'
import { SAVE_VERSION, type SaveMeta } from './types'
import { clearEmergencyForSlot, GAME_RECOVERY_SLOT, readEmergencyForSlot, type EmergencySaveRecord } from './session-recovery'
import { parseSceneSlotKey, sceneSlotKey, SCENE_PUBLIC_SLOTS } from '../scene/save-state'

export const PUBLIC_SLOTS = ['auto', 'slot1', 'slot2', 'slot3'] as const

export const isBackupSlot = (slot: string) => slot.endsWith('_bak')

let lastSaveTimestamp = 0
function nextSaveTimestamp(previous = 0): number {
  lastSaveTimestamp = Math.max(Date.now(), previous + 1, lastSaveTimestamp + 1)
  return lastSaveTimestamp
}

export async function writeSave(slot: string, data: any, label: string) {
  return withSaveSlotLock(slot, async () => {
    const old = await rawGet(slot)
    const ts = nextSaveTimestamp(old?.ts ?? 0)
    const json = JSON.stringify({ ...data, v: SAVE_VERSION })
    const record = { slot, json, sum: fnv(json), ts, label, level: data.character?.level ?? 1 }
    if (old) {
      try {
        await rawPutUnlocked({ ...old, slot: slot + '_bak' }) // автоматическая резервная копия
      } catch (err) {
        // При нехватке места под бэкап сохраняем актуальный слот, не теряя прогресс игрока
        if (!(err instanceof SaveQuotaError) && !isQuotaError(err)) throw err
      }
    }
    await rawPutUnlocked(record)
    if (slot === GAME_RECOVERY_SLOT || parseSceneSlotKey(slot)?.slot === GAME_RECOVERY_SLOT) {
      const emergency = readEmergencyForSlot(slot)
      if (emergency && emergency.ts < record.ts) clearEmergencyForSlot(slot)
    }
  })
}

function validRecord(record: any, slot: string): record is { slot: string; json: string; sum: string; ts: number } {
  return !!record && (record.slot === slot || record.slot === slot + '_bak') && typeof record.json === 'string' && typeof record.sum === 'string' &&
    typeof record.ts === 'number' && Number.isFinite(record.ts) && fnv(record.json) === record.sum
}

export async function readSave(slot: string): Promise<{ data: any; restoredFromBackup: boolean; restoredFromEmergency?: boolean } | null> {
  const [primary, backup] = await Promise.all([rawGet(slot), rawGet(slot + '_bak')])
  const candidates: Array<{ record: any; backup: boolean; emergency: boolean }> = [
    { record: primary, backup: false, emergency: false },
    { record: backup, backup: true, emergency: false },
  ]
  if (slot === GAME_RECOVERY_SLOT || parseSceneSlotKey(slot)?.slot === GAME_RECOVERY_SLOT) {
    const emergency = readEmergencyForSlot(slot)
    if (emergency) candidates.push({ record: emergency as EmergencySaveRecord, backup: false, emergency: true })
  }
  candidates.sort((a, b) => (Number(validRecord(b.record, slot)) - Number(validRecord(a.record, slot))) ||
    ((b.record?.ts ?? -1) - (a.record?.ts ?? -1)) || Number(b.emergency) - Number(a.emergency))
  for (const candidate of candidates) {
    const record = candidate.record
    if (!validRecord(record, slot)) continue
    try {
      return {
        data: migrate(JSON.parse(record.json)),
        restoredFromBackup: candidate.backup,
        ...(candidate.emergency ? { restoredFromEmergency: true } : {}),
      }
    } catch { /* try the next intact checkpoint */ }
  }
  return null
}

function inspectRecord(rec: any, slot: string, kind: 'world' | 'scene', sceneId?: string): SaveMeta | null {
  if (!rec || typeof rec.json !== 'string' || typeof rec.sum !== 'string') return null
  const ok = fnv(rec.json) === rec.sum
  let bunkerMode = false
  let sceneName: string | undefined
  if (ok) {
    try {
      const parsed = JSON.parse(rec.json)
      if (kind === 'world') bunkerMode = parsed?.flags?.bunker_mode === true
      else sceneName = typeof parsed?.scene?.sceneName === 'string' ? parsed.scene.sceneName : undefined
    } catch { /* invalid save payload is reported through ok */ }
  }
  return {
    slot,
    ts: rec.ts,
    label: rec.label,
    level: rec.level,
    ok,
    bunkerMode,
    kind,
    ...(sceneId ? { sceneId } : {}),
    ...(sceneName ? { sceneName } : {}),
  }
}

export async function listSceneSaves(sceneId: string): Promise<SaveMeta[]> {
  const out: SaveMeta[] = []
  for (const slot of SCENE_PUBLIC_SLOTS) {
    const key = sceneSlotKey(sceneId, slot)
    const rec = await rawGet(key)
    if (!rec) continue
    const meta = inspectRecord(rec, key, 'scene', sceneId)
    if (meta) out.push(meta)
  }
  return out
}

export async function listSaves(): Promise<SaveMeta[]> {
  const out: SaveMeta[] = []
  for (const slot of PUBLIC_SLOTS) {
    if (isBackupSlot(slot)) continue
    const rec = await rawGet(slot)
    if (!rec) continue
    const meta = inspectRecord(rec, slot, 'world')
    if (meta) out.push(meta)
  }
  const sceneKeys = await rawListSlots('scene:')
  for (const slot of sceneKeys) {
    if (isBackupSlot(slot)) continue
    const parsed = parseSceneSlotKey(slot)
    if (!parsed || parsed.slot === GAME_RECOVERY_SLOT) continue
    const rec = await rawGet(slot)
    if (!rec) continue
    const meta = inspectRecord(rec, slot, 'scene', parsed.sceneId)
    if (meta) out.push(meta)
  }
  return out
}

export async function deleteSave(slot: string) {
  await withSaveSlotLock(slot, async () => {
    await rawDelUnlocked(slot)
    if (!isBackupSlot(slot)) await rawDelUnlocked(slot + '_bak')
    if (slot === GAME_RECOVERY_SLOT || parseSceneSlotKey(slot)?.slot === GAME_RECOVERY_SLOT) clearEmergencyForSlot(slot)
  })
}
