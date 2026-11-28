import { fnv } from './checksum'
import { migrate } from './migration'
import { rawDel, rawGet, rawPut } from './storage'
import { SAVE_VERSION, type SaveMeta } from './types'

export async function writeSave(slot: string, data: any, label: string) {
  const old = await rawGet(slot)
  if (old) await rawPut({ ...old, slot: slot + '_bak' }) // автоматическая резервная копия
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
  for (const slot of ['auto', 'slot1', 'slot2', 'slot3']) {
    const rec = await rawGet(slot)
    if (rec) out.push({ slot, ts: rec.ts, label: rec.label, level: rec.level, ok: fnv(rec.json) === rec.sum })
  }
  return out
}

export const deleteSave = (slot: string) => rawDel(slot)
