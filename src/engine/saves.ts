// Сохранения: IndexedDB (с запасным localStorage), версионирование, контрольные суммы, автоматические резервные копии
export const SAVE_VERSION = 2
export interface SaveMeta { slot: string; ts: number; label: string; level: number; ok: boolean }

const DB = 'archon', ST = 'saves'
function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') return rej(new Error('no idb'))
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => { r.result.createObjectStore(ST, { keyPath: 'slot' }) }
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}
const fnv = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return (h >>> 0).toString(16) }

async function rawGet(slot: string): Promise<any | null> {
  try {
    const db = await open()
    return await new Promise((res, rej) => { const q = db.transaction(ST).objectStore(ST).get(slot); q.onsuccess = () => res(q.result ?? null); q.onerror = () => rej(q.error) })
  } catch { const v = localStorage.getItem('archon.save.' + slot); return v ? JSON.parse(v) : null }
}
async function rawPut(rec: any) {
  try {
    const db = await open()
    await new Promise<void>((res, rej) => { const tx = db.transaction(ST, 'readwrite'); tx.objectStore(ST).put(rec); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error) })
  } catch { try { localStorage.setItem('archon.save.' + rec.slot, JSON.stringify(rec)) } catch { /* переполнено */ } }
}
async function rawDel(slot: string) {
  try { const db = await open(); await new Promise<void>((res) => { const tx = db.transaction(ST, 'readwrite'); tx.objectStore(ST).delete(slot); tx.oncomplete = () => res() }) } catch { localStorage.removeItem('archon.save.' + slot) }
}

export async function writeSave(slot: string, data: any, label: string) {
  const old = await rawGet(slot)
  if (old) await rawPut({ ...old, slot: slot + '_bak' }) // автоматическая резервная копия
  const json = JSON.stringify({ ...data, v: SAVE_VERSION })
  await rawPut({ slot, json, sum: fnv(json), ts: Date.now(), label, level: data.character?.level ?? 1 })
}
export function migrate(d: any): any {
  if (!d.v || d.v < 2) { d.v = 2; d.stats ??= { kills: 0, peaceful: 0, secrets: 0 }; d.economy ??= { energy: 0.25, food: 0, water: 0, metal: 0, electronics: 0, medical: 0 }; d.propMods ??= {} }
  return d
}
export async function readSave(slot: string): Promise<{ data: any; restoredFromBackup: boolean } | null> {
  for (const [s, bak] of [[slot, false], [slot + '_bak', true]] as [string, boolean][]) {
    const rec = await rawGet(s)
    if (!rec) continue
    if (fnv(rec.json) !== rec.sum) continue // повреждено
    try { return { data: migrate(JSON.parse(rec.json)), restoredFromBackup: bak } } catch { /* следующая */ }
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
