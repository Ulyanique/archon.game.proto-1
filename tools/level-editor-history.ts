export interface EditorHistorySnapshot<T> {
  past: T[]
  future: T[]
}

export interface EditorHistory<T> {
  push(current: T): void
  undo(current: T): T | undefined
  redo(current: T): T | undefined
  discardLast(): void
  snapshot(): EditorHistorySnapshot<T>
  restore(snapshot: EditorHistorySnapshot<T>): void
  clear(): void
  readonly canUndo: boolean
  readonly canRedo: boolean
}

/** Bounded, snapshot-based undo/redo history shared by editor documents. */
export function createEditorHistory<T>(clone: (value: T) => T, limit = 60): EditorHistory<T> {
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError('History limit must be a positive integer')
  const past: T[] = []
  const future: T[] = []

  return {
    push(current) {
      past.push(clone(current))
      if (past.length > limit) past.shift()
      future.length = 0
    },
    undo(current) {
      const previous = past.pop()
      if (previous === undefined) return undefined
      future.push(clone(current))
      return previous
    },
    redo(current) {
      const next = future.pop()
      if (next === undefined) return undefined
      past.push(clone(current))
      if (past.length > limit) past.shift()
      return next
    },
    discardLast() {
      past.pop()
    },
    snapshot() {
      return { past: past.map(clone), future: future.map(clone) }
    },
    restore(snapshot) {
      past.splice(0, past.length, ...snapshot.past.slice(-limit).map(clone))
      future.splice(0, future.length, ...snapshot.future.slice(-limit).map(clone))
    },
    clear() {
      past.length = 0
      future.length = 0
    },
    get canUndo() { return past.length > 0 },
    get canRedo() { return future.length > 0 },
  }
}
