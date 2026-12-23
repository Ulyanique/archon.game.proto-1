import type * as THREE from 'three'
import type { LevelMaterial, LevelObject } from './document'
import type { ProceduralModelSourceId } from './model-source'

export interface ProceduralModelPatchAppearanceDifference {
  field: 'material' | 'color' | 'roughness' | 'metalness'
  source: Array<string | number>
  authored: string | number
}

export interface ProceduralModelPatchDifference {
  partId: string
  component: string
  transform: Array<{ field: 'position' | 'rotation' | 'scale'; source: [number, number, number]; authored: [number, number, number] }>
  appearance: ProceduralModelPatchAppearanceDifference[]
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
  authoredMaterials: readonly LevelMaterial[] = [],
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
    const sourceMaterials: Array<{ color?: string; roughness?: number; metalness?: number }> = []
    source.traverse((node) => {
      if (!('material' in node)) return
      const material = (node as THREE.Mesh).material
      for (const item of Array.isArray(material) ? material : [material]) {
        const candidate = item as THREE.Material & { color?: { getHexString(): string }; roughness?: number; metalness?: number }
        sourceMaterials.push({
          ...(candidate.color ? { color: `#${candidate.color.getHexString()}` } : {}),
          ...(typeof candidate.roughness === 'number' ? { roughness: candidate.roughness } : {}),
          ...(typeof candidate.metalness === 'number' ? { metalness: candidate.metalness } : {}),
        })
      }
    })
    const linkedMaterial = part.materialId ? authoredMaterials.find((material) => material.id === part.materialId) : undefined
    const appearance: ProceduralModelPatchAppearanceDifference[] = []
    if (part.materialId) appearance.push({ field: 'material', source: ['procedural source'], authored: linkedMaterial?.name ?? part.materialId })
    for (const field of ['color', 'roughness', 'metalness'] as const) {
      const authored = linkedMaterial?.[field] ?? part[field]
      if (authored === undefined) continue
      const sourceValues = [...new Set(sourceMaterials.flatMap((material) => material[field] === undefined ? [] : [material[field]!]))]
      const normalizedAuthored = field === 'color' && typeof authored === 'string' ? authored.toLowerCase() : authored
      if (!sourceValues.length || sourceValues.some((value) => typeof value === 'number' && typeof normalizedAuthored === 'number'
        ? Math.abs(value - normalizedAuthored) > 0.0001
        : value !== normalizedAuthored)) {
        appearance.push({ field, source: sourceValues.length ? sourceValues : ['unspecified'], authored })
      }
    }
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
