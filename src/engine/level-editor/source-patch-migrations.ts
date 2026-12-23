import type { LevelObject } from './document'
import { PROCEDURAL_MODEL_SOURCES, type ProceduralModelSourceId } from './model-source'

/** Each key is a stored source revision; its map migrates component anchors to the next revision. */
const SOURCE_PATCH_MIGRATIONS: Record<ProceduralModelSourceId, Record<number, Readonly<Record<string, string>>>> = {
  'vehicle:buggy': { 0: {}, 1: { 'speed-needle': 'speedometer-needle' } },
  'vehicle:boat': { 0: {} },
}

export interface MigratedProceduralModelPatch {
  sourceId: ProceduralModelSourceId
  fromRevision: number
  revision: number
  parts: LevelObject[]
  renamedAnchors: Array<{ from: string; to: string }>
}

export class UnsupportedProceduralModelRevisionError extends Error {
  constructor(sourceId: ProceduralModelSourceId, fromRevision: number, currentRevision: number) {
    super(`No safe patch migration for ${sourceId} revision ${fromRevision} → ${currentRevision}; authored data was preserved.`)
    this.name = 'UnsupportedProceduralModelRevisionError'
  }
}

export function currentProceduralModelRevision(sourceId: ProceduralModelSourceId): number {
  return PROCEDURAL_MODEL_SOURCES[sourceId].revision
}

/**
 * Apply only explicit, versioned component-anchor renames. Unknown anchors are kept intact so the
 * compatibility inspector can report them as conflicts; migrations never delete or guess a target.
 */
export function migrateProceduralModelPatch(
  sourceId: ProceduralModelSourceId,
  storedRevision: number | undefined,
  storedParts: readonly LevelObject[],
): MigratedProceduralModelPatch {
  const currentRevision = currentProceduralModelRevision(sourceId)
  const fromRevision = storedRevision ?? 0
  if (!Number.isSafeInteger(fromRevision) || fromRevision < 0 || fromRevision > currentRevision) {
    throw new UnsupportedProceduralModelRevisionError(sourceId, fromRevision, currentRevision)
  }

  let parts = storedParts.map((part) => ({ ...part }))
  const renamedAnchors: Array<{ from: string; to: string }> = []
  for (let revision = fromRevision; revision < currentRevision; revision++) {
    const migration = SOURCE_PATCH_MIGRATIONS[sourceId][revision]
    if (!migration) throw new UnsupportedProceduralModelRevisionError(sourceId, fromRevision, currentRevision)
    parts = parts.map((part) => {
      const from = part.runtimeComponent
      const to = from ? migration[from] : undefined
      if (!from || !to) return part
      renamedAnchors.push({ from, to })
      return { ...part, runtimeComponent: to }
    })
  }

  return { sourceId, fromRevision, revision: currentRevision, parts, renamedAnchors }
}
