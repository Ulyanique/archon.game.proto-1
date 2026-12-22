import type { LevelMaterial, LevelObject } from './document'
import { isLevelDocument } from './document'

export interface ModelDocument {
  version: 1
  name: string
  parts: LevelObject[]
  materials?: LevelMaterial[]
  source?: { id: 'vehicle:buggy' | 'vehicle:boat'; revision?: number }
}

/** A saved SketchUp-style assembly is a validated collection of reusable editor parts. */
export function isModelDocument(value: unknown): value is ModelDocument {
  if (!value || typeof value !== 'object') return false
  const model = value as Partial<ModelDocument>
  if (model.version !== 1 || typeof model.name !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(model.name)) return false
  if (!Array.isArray(model.parts) || model.parts.length < 1 || model.parts.length > 512) return false
  if (model.source !== undefined && (!model.source || typeof model.source !== 'object' || model.source.id !== 'vehicle:buggy' && model.source.id !== 'vehicle:boat' || model.source.revision !== undefined && (!Number.isSafeInteger(model.source.revision) || model.source.revision < 0 || model.source.revision > 1_000_000))) return false
  if (!model.parts.every((part) => part && typeof part === 'object' && part.behavior === undefined && part.assembly === undefined && (part.runtimeComponent === undefined || !!model.source && typeof part.runtimeComponent === 'string' && /^[a-zA-Z0-9:_-]{1,80}$/.test(part.runtimeComponent)) && (model.source || part.runtimeComponent === undefined))) return false
  if (model.source && (!model.parts.some((part) => part.runtimeComponent !== undefined) || new Set(model.parts.flatMap((part) => part.runtimeComponent ? [part.runtimeComponent] : [])).size !== model.parts.filter((part) => part.runtimeComponent !== undefined).length)) return false
  return isLevelDocument({
    version: 1,
    name: model.name,
    spawn: [0, 0, 0],
    objects: model.parts,
    ...(model.materials !== undefined ? { materials: model.materials } : {}),
  }, model.source?.id)
}
