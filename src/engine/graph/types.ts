/** Единый формат графа для материалов, геометрии и игровой логики. */
export type PinType = 'exec' | 'number' | 'boolean' | 'string' | 'vec3' | 'color' | 'uv' | 'object' | 'mesh' | 'any'
export type GraphVec3 = [number, number, number]
export type GraphValue = number | boolean | string | GraphVec3

export interface PinDef {
  id: string
  label: string
  type: PinType
  /** Значение неподключённого входа. Пин без значения обязателен, если помечен required. */
  value?: GraphValue
  min?: number
  max?: number
  step?: number
  required?: boolean
}

export interface FieldDef {
  id: string
  label: string
  kind: 'number' | 'text' | 'select' | 'boolean' | 'color' | 'object' | 'asset'
  value: GraphValue
  options?: readonly (readonly [value: string, label: string])[]
  min?: number
  max?: number
  step?: number
}

export interface NodeDef {
  type: string
  label: string
  category: string
  /** Поисковые синонимы палитры: пользователь ищет «кирпич», а не pattern.brick. */
  keywords?: string
  hint?: string
  inputs: readonly PinDef[]
  outputs: readonly PinDef[]
  fields?: readonly FieldDef[]
  /** Узел-приёмник графа (выход материала/геометрии): удалять и дублировать нельзя. */
  sink?: boolean
}

export interface GraphNode {
  id: string
  type: string
  x: number
  y: number
  /** Значения полей и неподключённых входов; отсутствующие берутся из описания узла. */
  values?: Record<string, GraphValue>
}

export interface GraphLink {
  id: string
  from: string
  out: string
  to: string
  in: string
}

export interface Graph {
  version: 1
  nodes: GraphNode[]
  links: GraphLink[]
}

export type NodeRegistry = ReadonlyMap<string, NodeDef>

export function createRegistry(definitions: readonly NodeDef[]): NodeRegistry {
  const registry = new Map<string, NodeDef>()
  for (const definition of definitions) {
    if (registry.has(definition.type)) throw new Error(`Повторная регистрация узла ${definition.type}`)
    registry.set(definition.type, definition)
  }
  return registry
}
