import { fnv } from './checksum'
import { migrate } from './migration'
import { isQuotaError, rawDel, rawGet, rawPut, SaveQuotaError } from './storage'
import { SAVE_VERSION, type SaveMeta } from './types'

export const PUBLIC_SLOTS = ['auto', 'slot1', 'slot2', 'slot3'] as const

export const isBackupSlot = (slot: string) => slot.endsWith('_bak')

export async function writeSave(slot: string, data: any, label: string) {
  const old = await rawGet(slot)
  if (old) {
    try {
      await rawPut({ ...old, slot: slot + '_bak' }) // автоматическая резервная копия
    } catch (err) {
      // При нехватке места под бэкап сохраняем актуальный слот, не теряя прогресс игрока
      if (!(err instanceof SaveQuotaError) && !isQuotaError(err)) throw err
    }
  }
  const json = JSON.stringify({ ...data, v: SAVE_VERSION })
  await rawPut({ slot, json, sum: fnv(json), ts: Date.now(), label, level: data.character?.level ?? 1 })
}

export async function readSave(slot: string): Promise<{ data: any; restoredFromBackup: boolean } | null> {
  for (const [s, bak] of [
    [slot, false],
    [slot + '_bak', true],
  ] as [string, boolean][]) {
    const rec = await rawGet(s)
    if (!rec) continue
    if (fnv(rec.json) !== rec.sum) continue // повреждено
    try {
      return { data: migrate(JSON.parse(rec.json)), restoredFromBackup: bak }
    } catch {
      /* следующая */
    }
  }
  return null
}

export async function listSaves(): Promise<SaveMeta[]> {
  const out: SaveMeta[] = []
  for (const slot of PUBLIC_SLOTS) {
    if (isBackupSlot(slot)) continue
    const rec = await rawGet(slot)
    if (rec) out.push({ slot, ts: rec.ts, label: rec.label, level: rec.level, ok: fnv(rec.json) === rec.sum })
  }
  return out
}

export async function deleteSave(slot: string) {
  await rawDel(slot)
  if (!isBackupSlot(slot)) await rawDel(slot + '_bak')
}
