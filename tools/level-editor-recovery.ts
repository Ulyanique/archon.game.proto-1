import { isLevelDocument, type LevelDocument, type Vec3Tuple } from '../src/engine/level-editor/document'
import type { ModelDocument } from '../src/engine/level-editor/model-document'
import type { EditorHistorySnapshot } from './level-editor-history'

const DATABASE = 'archon-level-editor-recovery'
const STORE = 'sessions'
const KEY = 'active'
const FALLBACK_KEY = 'archon.level-editor.recovery.fallback.v1'
const SCHEMA_VERSION = 1

export interface EditorRecoveryView {
  selectedId: string | null
  selectedQuestId: string | null
  selectedMaterialId: string | null
  isolatedObjectId: string | null
  activeTool: 'translate' | 'rotate' | 'scale'
  cameraPosition: Vec3Tuple
  cameraTarget: Vec3Tuple
}

export interface EditorRecoverySnapshot {
  schemaVersion: 1
  savedAt: number
  mode: 'level' | 'model'
  workspaceMode: 'level' | 'models' | 'model-edit' | 'materials' | 'logic'
  activeLevelName: string
  workingName: string
  document: LevelDocument
  levelDocument: LevelDocument
  levelWorkingName: string
  levelView: EditorRecoveryView
  dirty: boolean
  levelDirty: boolean
  modelSource?: ModelDocument['source']
  selectedId: string | null
  selectedQuestId: string | null
  selectedMaterialId: string | null
  isolatedObjectId: string | null
  selectedAsset: string
  assetSearch: string
  assetCategory: string
  activeTool: 'translate' | 'rotate' | 'scale'
  transformSpace: 'local' | 'world'
  snapEnabled: boolean
  translationSnapStep: string
  rotationSnapStep: string
  cameraPosition: Vec3Tuple
  cameraTarget: Vec3Tuple
  history: EditorHistorySnapshot<LevelDocument>
  levelHistory: EditorHistorySnapshot<LevelDocument>
}

type RecoveryEnvelope = { version: 1; savedAt: number; payload: string; checksum: string }
type RecoveryStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function checksum(value: string) {
  let hash = 0x811c9dc5
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export function encodeRecoverySnapshot(value: unknown, savedAt = Date.now()): string {
  const payload = JSON.stringify(value)
  return JSON.stringify({ version: SCHEMA_VERSION, savedAt, payload, checksum: checksum(payload) } satisfies RecoveryEnvelope)
}

export function decodeRecoverySnapshot(serialized: string): unknown {
  const envelope = JSON.parse(serialized) as Partial<RecoveryEnvelope>
  if (envelope.version !== SCHEMA_VERSION || !Number.isFinite(envelope.savedAt) || typeof envelope.payload !== 'string' || typeof envelope.checksum !== 'string' || checksum(envelope.payload) !== envelope.checksum) {
    throw new Error('Черновик редактора повреждён или имеет неподдерживаемую версию')
  }
  return JSON.parse(envelope.payload) as unknown
}

export function isEditorRecoverySnapshot(value: unknown): value is EditorRecoverySnapshot {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<EditorRecoverySnapshot>
  const finiteTuple = (tuple: unknown): tuple is Vec3Tuple => Array.isArray(tuple) && tuple.length === 3 && tuple.every((component) => typeof component === 'number' && Number.isFinite(component))
  const historyValid = (history: unknown): history is EditorHistorySnapshot<LevelDocument> => {
    if (!history || typeof history !== 'object') return false
    const snapshot = history as Partial<EditorHistorySnapshot<LevelDocument>>
    return Array.isArray(snapshot.past) && Array.isArray(snapshot.future) && snapshot.past.every((entry) => isLevelDocument(entry)) && snapshot.future.every((entry) => isLevelDocument(entry))
  }
  const viewValid = (view: unknown): view is EditorRecoveryView => {
    if (!view || typeof view !== 'object') return false
    const candidateView = view as Partial<EditorRecoveryView>
    return (candidateView.selectedId === null || typeof candidateView.selectedId === 'string') &&
      (candidateView.selectedQuestId === null || typeof candidateView.selectedQuestId === 'string') &&
      (candidateView.selectedMaterialId === null || typeof candidateView.selectedMaterialId === 'string') &&
      (candidateView.isolatedObjectId === null || typeof candidateView.isolatedObjectId === 'string') &&
      (candidateView.activeTool === 'translate' || candidateView.activeTool === 'rotate' || candidateView.activeTool === 'scale') &&
      finiteTuple(candidateView.cameraPosition) && finiteTuple(candidateView.cameraTarget)
  }
  return candidate.schemaVersion === 1 && Number.isFinite(candidate.savedAt) &&
    (candidate.mode === 'level' || candidate.mode === 'model') &&
    (candidate.workspaceMode === 'level' || candidate.workspaceMode === 'models' || candidate.workspaceMode === 'model-edit' || candidate.workspaceMode === 'materials' || candidate.workspaceMode === 'logic') &&
    typeof candidate.activeLevelName === 'string' && typeof candidate.workingName === 'string' &&
    isLevelDocument(candidate.document) && isLevelDocument(candidate.levelDocument) &&
    typeof candidate.levelWorkingName === 'string' && viewValid(candidate.levelView) &&
    typeof candidate.dirty === 'boolean' && typeof candidate.levelDirty === 'boolean' &&
    (candidate.selectedId === null || typeof candidate.selectedId === 'string') &&
    (candidate.selectedQuestId === null || typeof candidate.selectedQuestId === 'string') &&
    (candidate.selectedMaterialId === null || typeof candidate.selectedMaterialId === 'string') &&
    (candidate.isolatedObjectId === null || typeof candidate.isolatedObjectId === 'string') &&
    typeof candidate.selectedAsset === 'string' && typeof candidate.assetSearch === 'string' && typeof candidate.assetCategory === 'string' &&
    (candidate.activeTool === 'translate' || candidate.activeTool === 'rotate' || candidate.activeTool === 'scale') &&
    (candidate.transformSpace === 'local' || candidate.transformSpace === 'world') && typeof candidate.snapEnabled === 'boolean' &&
    typeof candidate.translationSnapStep === 'string' && typeof candidate.rotationSnapStep === 'string' &&
    finiteTuple(candidate.cameraPosition) && finiteTuple(candidate.cameraTarget) && historyValid(candidate.history) && historyValid(candidate.levelHistory)
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'))
  })
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB transaction failed'))
    transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB transaction aborted'))
  })
}

let databasePromise: Promise<IDBDatabase> | null = null
function openDatabase(): Promise<IDBDatabase> {
  if (databasePromise) return databasePromise
  databasePromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { databasePromise = null; reject(new Error('IndexedDB unavailable')); return }
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE)
    }
    request.onsuccess = () => {
      request.result.onversionchange = () => { request.result.close(); databasePromise = null }
      resolve(request.result)
    }
    request.onerror = () => { databasePromise = null; reject(request.error ?? new Error('Unable to open editor recovery database')) }
    request.onblocked = () => { databasePromise = null; reject(new Error('Editor recovery database is blocked by another tab')) }
  })
  return databasePromise
}

function readFallback(storage: RecoveryStorage): EditorRecoverySnapshot | null {
  const raw = storage.getItem(FALLBACK_KEY)
  if (!raw) return null
  const value = decodeRecoverySnapshot(raw)
  if (!isEditorRecoverySnapshot(value)) throw new Error('Черновик редактора не прошёл проверку формата')
  return value
}

/** Durable, versioned recovery checkpoint for the active editor session. */
export function createLevelEditorRecoveryStore(storage: RecoveryStorage) {
  return {
    async load(): Promise<EditorRecoverySnapshot | null> {
      let indexedDbSnapshot: EditorRecoverySnapshot | null = null
      let indexedDbError: unknown
      try {
        const db = await openDatabase()
        const transaction = db.transaction(STORE, 'readonly')
        const request = transaction.objectStore(STORE).get(KEY)
        const raw = await requestResult(request) as string | undefined
        await transactionDone(transaction)
        if (raw) {
          const value = decodeRecoverySnapshot(raw)
          if (!isEditorRecoverySnapshot(value)) throw new Error('Черновик редактора не прошёл проверку формата')
          indexedDbSnapshot = value
        }
      } catch (error) { indexedDbError = error }
      let fallbackSnapshot: EditorRecoverySnapshot | null = null
      let fallbackError: unknown
      try { fallbackSnapshot = readFallback(storage) } catch (error) { fallbackError = error }
      if (indexedDbSnapshot && fallbackSnapshot) return fallbackSnapshot.savedAt > indexedDbSnapshot.savedAt ? fallbackSnapshot : indexedDbSnapshot
      if (indexedDbSnapshot) return indexedDbSnapshot
      if (fallbackSnapshot) return fallbackSnapshot
      if (indexedDbError && fallbackError) {
        throw new Error(`Не удалось прочитать черновик редактора: ${indexedDbError instanceof Error ? indexedDbError.message : 'ошибка IndexedDB'}; резервное хранилище: ${fallbackError instanceof Error ? fallbackError.message : 'ошибка'}`)
      }
      if (fallbackError) throw fallbackError
      if (indexedDbError && typeof indexedDB !== 'undefined') throw indexedDbError
      return null
    },
    async save(value: EditorRecoverySnapshot): Promise<void> {
      if (!isEditorRecoverySnapshot(value)) throw new Error('Черновик редактора не прошёл проверку формата')
      const serialized = encodeRecoverySnapshot(value, value.savedAt)
      try {
        const db = await openDatabase()
        const transaction = db.transaction(STORE, 'readwrite')
        transaction.objectStore(STORE).put(serialized, KEY)
        await transactionDone(transaction)
        try {
          const fallback = readFallback(storage)
          if (!fallback || fallback.savedAt <= value.savedAt) storage.removeItem(FALLBACK_KEY)
        } catch { /* The committed IndexedDB value remains authoritative; load validates both copies. */ }
      } catch (indexedDbError) {
        try {
          let existingSavedAt = -1
          try { existingSavedAt = readFallback(storage)?.savedAt ?? -1 } catch { /* Replace only an invalid fallback after validating this new snapshot. */ }
          if (existingSavedAt <= value.savedAt) storage.setItem(FALLBACK_KEY, serialized)
        }
        catch (fallbackError) {
          throw new Error(`Автовосстановление не сохранено: ${indexedDbError instanceof Error ? indexedDbError.message : 'ошибка IndexedDB'}; резервное хранилище: ${fallbackError instanceof Error ? fallbackError.message : 'ошибка'}`)
        }
      }
    },
    saveEmergency(value: EditorRecoverySnapshot): void {
      if (!isEditorRecoverySnapshot(value)) throw new Error('Черновик редактора не прошёл проверку формата')
      storage.setItem(FALLBACK_KEY, encodeRecoverySnapshot(value, value.savedAt))
    },
    async clear(): Promise<void> {
      let indexedDbError: unknown
      try {
        const db = await openDatabase()
        const transaction = db.transaction(STORE, 'readwrite')
        transaction.objectStore(STORE).delete(KEY)
        await transactionDone(transaction)
      } catch (error) { indexedDbError = error }
      try { storage.removeItem(FALLBACK_KEY) }
      catch (fallbackError) {
        if (indexedDbError) throw new Error('Не удалось очистить черновик ни в IndexedDB, ни в резервном хранилище')
        throw fallbackError
      }
      if (indexedDbError) {
        // A missing IndexedDB is normal when the fallback was used; the fallback is now cleared.
        if (typeof indexedDB !== 'undefined') throw indexedDbError
      }
    },
  }
}
