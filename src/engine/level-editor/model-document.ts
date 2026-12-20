import type { LevelMaterial, LevelObject } from './document'
import { isLevelDocument } from './document'

export interface ModelDocument {
  version: 1
  name: string
  parts: LevelObject[]
  materials?: LevelMaterial[]
}

/** A saved SketchUp-style assembly is a validated collection of reusable editor parts. */
export function isModelDocument(value: unknown): value is ModelDocument {
  if (!value || typeof value !== 'object') return false
  const model = value as Partial<ModelDocument>
  if (model.version !== 1 || typeof model.name !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(model.name)) return false
  if (!Array.isArray(model.parts) || model.parts.length < 1 || model.parts.length > 512) return false
  if (!model.parts.every((part) => part && typeof part === 'object' && part.behavior === undefined && part.assembly === undefined)) return false
  return isLevelDocument({
    version: 1,
    name: model.name,
    spawn: [0, 0, 0],
    objects: model.parts,
    ...(model.materials !== undefined ? { materials: model.materials } : {}),
  })
}
