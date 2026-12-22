import type * as THREE from 'three'
import type { LevelObject } from './document'
import type { ProceduralModelSourceId } from './model-source'

export interface ProceduralModelPatchDifference {
  partId: string
  component: string
  transform: Array<{ field: 'position' | 'rotation' | 'scale'; source: [number, number, number]; authored: [number, number, number] }>
  appearance: string[]
}

export interface ProceduralModelPatchReport {
  sourceId: ProceduralModelSourceId
  matched: string[]
  added: string[]
  missing: string[]
  ambiguous: string[]
  duplicateOverrides: string[]
  differences: ProceduralModelPatchDifference[]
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
  for (const node of sourceRoot.children) if (node.name) counts.set(node.name, (counts.get(node.name) ?? 0) + 1)

  const report: ProceduralModelPatchReport = { sourceId, matched: [], added: [], missing: [], ambiguous: [], duplicateOverrides: [], differences: [] }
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
    if (count === 0) { report.missing.push(component); continue }
    if (count > 1) { report.ambiguous.push(component); continue }
    report.matched.push(component)
    const source = sourceRoot.children.find((node) => node.name === component)!
    const transform: ProceduralModelPatchDifference['transform'] = []
    const fields = [
      ['position', source.position.toArray(), part.position],
      ['rotation', [source.rotation.x, source.rotation.y, source.rotation.z], part.rotation],
      ['scale', source.scale.toArray(), part.scale],
    ] as const
    for (const [field, base, authored] of fields) {
      if (base.some((value, index) => Math.abs(value - authored[index]!) > 0.0001)) {
        transform.push({ field, source: base as [number, number, number], authored: [...authored] as [number, number, number] })
      }
    }
    const appearance = [
      ...(part.materialId ? ['shared material'] : []),
      ...(part.color ? ['color'] : []),
      ...(part.roughness !== undefined ? ['roughness'] : []),
      ...(part.metalness !== undefined ? ['metalness'] : []),
    ]
    if (transform.length || appearance.length) report.differences.push({ partId: part.id, component, transform, appearance })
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
