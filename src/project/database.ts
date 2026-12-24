export type StoreName = 'scenes' | 'assets' | 'drafts' | 'project'
const NAME = 'archon-project', VERSION = 1
let opening: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(NAME, VERSION)
    request.onupgradeneeded = () => { for (const store of ['scenes', 'assets', 'drafts', 'project']) if (!request.result.objectStoreNames.contains(store)) request.result.createObjectStore(store) }
    request.onsuccess = () => { request.result.onversionchange = () => { request.result.close(); opening = null }; resolve(request.result) }
    request.onerror = () => reject(request.error ?? new Error('Хранилище браузера недоступно'))
    request.onblocked = () => reject(new Error('Хранилище занято другой вкладкой'))
  }).catch((error) => { opening = null; throw error })
  return opening
}
async function run<T>(store: StoreName, mode: IDBTransactionMode, work: (target: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await open()
  return new Promise<T>((resolve, reject) => {
    const transaction = database.transaction(store, mode, mode === 'readwrite' ? { durability: 'strict' } : undefined)
    const request = work(transaction.objectStore(store))
    // Успех сообщается только после завершения транзакции: данные уже на диске.
    transaction.oncomplete = () => resolve(request.result)
    transaction.onabort = transaction.onerror = () => reject(transaction.error ?? request.error ?? new Error('Не удалось записать в хранилище браузера'))
  })
}
export const database = {
  get: <T>(store: StoreName, key: string) => run<T | undefined>(store, 'readonly', (target) => target.get(key) as IDBRequest<T | undefined>),
  keys: (store: StoreName) => run(store, 'readonly', (target) => target.getAllKeys()).then((keys) => keys.map(String)),
  put: (store: StoreName, key: string, value: unknown) => run(store, 'readwrite', (target) => target.put(value, key)).then(() => undefined),
  remove: (store: StoreName, key: string) => run(store, 'readwrite', (target) => target.delete(key)).then(() => undefined),
}
