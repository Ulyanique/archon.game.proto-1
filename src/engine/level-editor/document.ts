import type { KitKind } from '../kit-contract'

export const PRIMITIVE_MODELS = ['box', 'cylinder', 'sphere'] as const
export type EditorModel = typeof PRIMITIVE_MODELS[number] | KitKind
export type Vec3Tuple = [number, number, number]

export interface LevelObject {
  id: string
  name: string
  model: EditorModel
  position: Vec3Tuple
  rotation: Vec3Tuple
  scale: Vec3Tuple
  color?: string
}

export interface LevelDocument {
  version: 1
  name: string
  spawn: Vec3Tuple
  objects: LevelObject[]
}

const KIT_MODELS: readonly string[] = [
  'civicBench', 'drainChannel', 'pallet', 'roadsideRubble', 'workbench', 'partsBin', 'flue',
  'cableTray', 'sign-workshop', 'supplyStack', 'medicalCabinet', 'waitingCanopy', 'wallVent', 'utilityBox',
  'marketStall', 'streetLamp', 'downpipe', 'tree', 'poplar', 'bench', 'planter', 'sink', 'radiator',
  'medicalBed', 'bin', 'litter', 'bulkhead', 'window', 'sign-clinic', 'sign-admin', 'sign-market',
  'sign-bar', 'sign-gate', 'sign-residential',
]
const MODELS = new Set<string>([...PRIMITIVE_MODELS, ...KIT_MODELS])
const finiteVec = (value: unknown): value is Vec3Tuple => Array.isArray(value) && value.length === 3 && value.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 10000)

export function isLevelDocument(value: unknown): value is LevelDocument {
  if (!value || typeof value !== 'object') return false
  const doc = value as Partial<LevelDocument>
  if (doc.version !== 1 || typeof doc.name !== 'string' || doc.name.length > 80 || !finiteVec(doc.spawn) || !Array.isArray(doc.objects) || doc.objects.length > 5000) return false
  const ids = new Set<string>()
  return doc.objects.every((object) => {
    if (!object || typeof object !== 'object') return false
    const item = object as Partial<LevelObject>
    if (typeof item.id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(item.id) || ids.has(item.id)) return false
    ids.add(item.id)
    if (typeof item.name !== 'string' || item.name.length > 120 || typeof item.model !== 'string' || !MODELS.has(item.model)) return false
    if (!finiteVec(item.position) || !finiteVec(item.rotation) || !finiteVec(item.scale)) return false
    if (item.scale.some((n) => n <= 0 || n > 100)) return false
    if (item.color !== undefined && (typeof item.color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(item.color))) return false
    return true
  })
}
