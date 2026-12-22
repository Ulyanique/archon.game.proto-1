import type * as THREE from 'three'
import type { LevelObject } from './document'
import type { ProceduralModelSourceId } from './model-source'

export interface ProceduralModelPatchReport {
  sourceId: ProceduralModelSourceId
  matched: string[]
  added: string[]
  missing: string[]
  ambiguous: string[]
  duplicateOverrides: string[]
}

/**
 * Compare a saved procedural-model patch to the current generated source without mutating either.
 * Runtime component names are stable patch anchors; missing or duplicate anchors are reported as
 * conflicts instead of silently dropping authored edits or crashing with an opaque lookup error.
 */
export function inspectProceduralModelPatch(
  sourceRoot: THREE.Object3D,
  sourceId: ProceduralModelSourceId,
  parts: readonly LevelObject[],
): ProceduralModelPatchReport {
  const counts = new Map<string, number>()
  sourceRoot.traverse((node) => {
    if (node.name) counts.set(node.name, (counts.get(node.name) ?? 0) + 1)
  })

  const report: ProceduralModelPatchReport = { sourceId, matched: [], added: [], missing: [], ambiguous: [], duplicateOverrides: [] }
  const seenOverrides = new Set<string>()
  const duplicateOverrides = new Set<string>()
  for (const part of parts) {
    const component = part.runtimeComponent
    if (!component) {
      report.added.push(part.id)
      continue
    }
    if (seenOverrides.has(component)) { duplicateOverrides.add(component); continue }
    seenOverrides.add(component)
    const count = counts.get(component) ?? 0
    if (count === 1) report.matched.push(component)
    else if (count === 0) report.missing.push(component)
    else report.ambiguous.push(component)
  }
  report.duplicateOverrides = [...duplicateOverrides]
  return report
}

export class ProceduralModelPatchConflictError extends Error {
  readonly report: ProceduralModelPatchReport

  constructor(report: ProceduralModelPatchReport) {
    const details = [
      ...(report.missing.length ? [`unresolved (removed or renamed): ${report.missing.join(', ')}`] : []),
      ...(report.ambiguous.length ? [`ambiguous: ${report.ambiguous.join(', ')}`] : []),
      ...(report.duplicateOverrides.length ? [`multiple overrides: ${report.duplicateOverrides.join(', ')}`] : []),
    ].join('; ')
    super(`Procedural model patch conflict for ${report.sourceId} (${details}). Authored data was preserved.`)
    this.name = 'ProceduralModelPatchConflictError'
    this.report = report
  }
}

export function assertProceduralModelPatchCompatible(report: ProceduralModelPatchReport): void {
  if (report.missing.length || report.ambiguous.length || report.duplicateOverrides.length) throw new ProceduralModelPatchConflictError(report)
}
