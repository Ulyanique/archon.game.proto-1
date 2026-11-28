export const DB = 'archon',
  ST = 'saves'

export function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') return rej(new Error('no idb'))
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => {
      r.result.createObjectStore(ST, { keyPath: 'slot' })
    }
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}

export async function rawGet(slot: string): Promise<any | null> {
  try {
    const db = await open()
    return await new Promise((res, rej) => {
      const q = db.transaction(ST).objectStore(ST).get(slot)
      q.onsuccess = () => res(q.result ?? null)
      q.onerror = () => rej(q.error)
    })
  } catch {
    const v = localStorage.getItem('archon.save.' + slot)
    return v ? JSON.parse(v) : null
  }
}

export async function rawPut(rec: any) {
  try {
    const db = await open()
    await new Promise<void>((res, rej) => {
      const tx = db.transaction(ST, 'readwrite')
      tx.objectStore(ST).put(rec)
      tx.oncomplete = () => res()
      tx.onerror = () => rej(tx.error)
    })
  } catch {
    try {
      localStorage.setItem('archon.save.' + rec.slot, JSON.stringify(rec))
    } catch {
      /* переполнено */
    }
  }
}

export async function rawDel(slot: string) {
  try {
    const db = await open()
    await new Promise<void>((res) => {
      const tx = db.transaction(ST, 'readwrite')
      tx.objectStore(ST).delete(slot)
      tx.oncomplete = () => res()
    })
  } catch {
    localStorage.removeItem('archon.save.' + slot)
  }
}
