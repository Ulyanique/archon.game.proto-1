// Сохранения: IndexedDB (с запасным localStorage), версионирование, контрольные суммы, автоматические резервные копии
export const SAVE_VERSION = 2

export interface SaveMeta {
  slot: string
  ts: number
  label: string
  level: number
  ok: boolean
  /** Whether loading this save would place the player inside the sealed starter bunker. */
  bunkerMode: boolean
}
