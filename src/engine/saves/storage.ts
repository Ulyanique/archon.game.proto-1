import { fnv } from './checksum'

export const DB = 'archon',
  ST = 'saves'

export class SaveQuotaError extends Error {
  constructor(message = 'Превышена квота хранилища сохранений') {
    super(message)
    this.name = 'SaveQuotaError'
  }
}

export function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const e = err as { name?: string; code?: number; message?: string }
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014 ||
    /quota/i.test(e.message ?? '')
  )
}

let dbPromise: Promise<IDBDatabase> | null = null

export function resetDbConnection() {
  const prev = dbPromise
  dbPromise = null
  if (prev) {
    prev.then((db) => db.close()).catch(() => {})
  }
}

export function open(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise<IDBDatabase>((res, rej) => {
    if (typeof indexedDB === 'undefined') {
      dbPromise = null
      return rej(new Error('no idb'))
    }
    let r: IDBOpenDBRequest
    try {
      r = indexedDB.open(DB, 1)
    } catch (err) {
      dbPromise = null
      return rej(err)
    }
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains(ST)) {
        r.result.createObjectStore(ST, { keyPath: 'slot' })
      }
    }
    r.onsuccess = () => {
      const db = r.result
      db.onversionchange = () => {
        db.close()
        if (dbPromise) dbPromise = null
      }
      db.onclose = () => {
        dbPromise = null
      }
      res(db)
    }
    r.onerror = () => {
      dbPromise = null
      rej(r.error ?? new Error('idb open error'))
    }
    r.onblocked = () => {
      dbPromise = null
    }
  })
  return dbPromise
}

async function withDb<T>(run: (db: IDBDatabase) => Promise<T>): Promise<T> {
  let db = await open()
  try {
    return await run(db)
  } catch (err: any) {
    if (err?.name === 'InvalidStateError') {
      dbPromise = null
      db = await open()
      return await run(db)
    }
    throw err
  }
}

function intactRecord(record: any, slot: string): boolean {
  return !!record && record.slot === slot && typeof record.json === 'string' && typeof record.sum === 'string' &&
    Number.isFinite(record.ts) && fnv(record.json) === record.sum
}

function writeLocal(rec: any): void {
  const old = localGet(rec.slot)
  if (intactRecord(old, rec.slot) && intactRecord(rec, rec.slot) && old.ts >= rec.ts) return
  globalThis.localStorage.setItem('archon.save.' + rec.slot, JSON.stringify(rec))
}

export async function withSaveSlotLock<T>(slot: string, action: () => T): Promise<T> {
  const owner = slot.endsWith('_bak') ? slot.slice(0, -4) : slot
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  if (locks) return locks.request(`archon-save:${owner}`, action)
  return action()
}

function localGet(slot: string): any | null {
  try {
    const raw = globalThis.localStorage?.getItem('archon.save.' + slot)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export async function rawGet(slot: string): Promise<any | null> {
  let durable: any | null = null
  try {
    durable = await withDb(
      (db) =>
        new Promise((res, rej) => {
          const q = db.transaction(ST).objectStore(ST).get(slot)
          q.onsuccess = () => res(q.result ?? null)
          q.onerror = () => rej(q.error)
        }),
    )
  } catch { /* localStorage may contain the newer record after an aborted IDB transaction */ }

  const fallback = localGet(slot)
  const durableIntact = intactRecord(durable, slot)
  const fallbackIntact = intactRecord(fallback, slot)
  if (fallbackIntact && (!durableIntact || fallback.ts > durable.ts)) return fallback
  return durable ?? fallback
}

function writeTx(db: IDBDatabase, rec: any): Promise<void> {
  return new Promise<void>((res, rej) => {
    const tx = db.transaction(ST, 'readwrite')
    const store = tx.objectStore(ST)
    const current = store.get(rec.slot)
    current.onsuccess = () => {
      const old = current.result
      // Readwrite transactions are serialized by IndexedDB across tabs. Keep a later
      // checkpoint if an older tab's delayed write reaches this transaction afterward.
      if (!intactRecord(old, rec.slot) || old.ts < rec.ts) store.put(rec)
    }
    tx.oncomplete = () => res()
    tx.onerror = () => rej(tx.error ?? new Error('idb write error'))
    tx.onabort = () => rej(tx.error ?? new Error('idb write aborted'))
  })
}

function delTx(db: IDBDatabase, slot: string): Promise<void> {
  return new Promise<void>((res, rej) => {
    const tx = db.transaction(ST, 'readwrite')
    tx.objectStore(ST).delete(slot)
    tx.oncomplete = () => res()
    tx.onerror = () => rej(tx.error ?? new Error('idb delete error'))
    tx.onabort = () => rej(tx.error ?? new Error('idb delete aborted'))
  })
}

export async function rawPut(rec: any): Promise<void> {
  await withSaveSlotLock(rec.slot, () => rawPutUnlocked(rec))
}

/** Caller must hold withSaveSlotLock for the record's primary slot. */
export async function rawPutUnlocked(rec: any): Promise<void> {
  try {
    await withDb(async (db) => {
      try {
        await writeTx(db, rec)
      } catch (err) {
        // Если не хватило квоты на основной слот — освобождаем старую резервную копию этого слота и повторяем
        if (isQuotaError(err) && typeof rec?.slot === 'string' && !rec.slot.endsWith('_bak')) {
          await delTx(db, rec.slot + '_bak').catch(() => {})
          await writeTx(db, rec)
          return
        }
        throw err
      }
    })
  } catch (idbErr) {
    if (isQuotaError(idbErr)) {
      // Пробуем резервный localStorage, но при переполнении явно сигнализируем SaveQuotaError
      try {
        if (typeof rec?.slot === 'string' && !rec.slot.endsWith('_bak')) {
          localStorage.removeItem('archon.save.' + rec.slot + '_bak')
        }
        writeLocal(rec)
        return
      } catch {
        throw new SaveQuotaError()
      }
    }
    try {
      writeLocal(rec)
    } catch (lsErr) {
      if (isQuotaError(lsErr)) throw new SaveQuotaError()
      throw lsErr
    }
  }
}

export async function rawDel(slot: string): Promise<void> {
  await withSaveSlotLock(slot, () => rawDelUnlocked(slot))
}

/** Caller must hold withSaveSlotLock for the primary slot. */
export async function rawDelUnlocked(slot: string): Promise<void> {
  try {
    await withDb((db) => delTx(db, slot))
  } catch {
    /* fallback below */
  }
  try {
    localStorage.removeItem('archon.save.' + slot)
  } catch {
    /* ignore */
  }
}

/** Список имён слотов с указанным префиксом из IndexedDB и резервного localStorage. */
export async function rawListSlots(prefix: string): Promise<string[]> {
  const found = new Set<string>()
  try {
    await withDb(
      (db) =>
        new Promise<void>((res, rej) => {
          const req = db.transaction(ST).objectStore(ST).getAllKeys()
          req.onsuccess = () => {
            for (const key of req.result ?? []) {
              if (typeof key === 'string' && key.startsWith(prefix)) found.add(key)
            }
            res()
          }
          req.onerror = () => rej(req.error)
        }),
    )
  } catch { /* localStorage fallback below */ }
  try {
    const ls = globalThis.localStorage
    const keyPrefix = 'archon.save.' + prefix
    if (ls && typeof ls.length === 'number' && typeof ls.key === 'function') {
      for (let i = 0; i < ls.length; i++) {
        const key = ls.key(i)
        if (key && key.startsWith(keyPrefix)) found.add(key.slice('archon.save.'.length))
      }
    }
  } catch { /* ignore unavailable localStorage */ }
  return [...found]
}
