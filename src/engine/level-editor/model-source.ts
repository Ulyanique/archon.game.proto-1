/** Stable procedural-model source IDs stored in authored model and level documents.
 * GLB/imported sources can be added as a separate format without changing part transforms.
 */
export const PROCEDURAL_MODEL_SOURCES = {
  'vehicle:buggy': {
    revision: 2,
    label: 'Багги',
    components: [
      'body-shell', 'lighting', 'cockpit', 'steering-wheel', 'speedometer-needle',
      'wheel:0', 'wheel:1', 'wheel:2', 'wheel:3',
      'suspension:0', 'suspension:1', 'suspension:2', 'suspension:3',
    ],
  },
  'vehicle:boat': {
    revision: 1,
    label: 'Лодка',
    components: ['hull', 'outboard'],
  },
} as const

export type ProceduralModelSourceId = keyof typeof PROCEDURAL_MODEL_SOURCES
export const RUNTIME_MODEL_COMPONENTS: Readonly<Record<ProceduralModelSourceId, ReadonlySet<string>>> = {
  'vehicle:buggy': new Set(PROCEDURAL_MODEL_SOURCES['vehicle:buggy'].components),
  'vehicle:boat': new Set(PROCEDURAL_MODEL_SOURCES['vehicle:boat'].components),
}

export interface ProceduralModelSourceComponentReport {
  sourceId: ProceduralModelSourceId
  missing: string[]
  unregistered: string[]
  duplicate: string[]
}

/** Compare generated root anchors with the revisioned source manifest; mismatches need an explicit migration. */
export function inspectProceduralModelSourceComponents(
  sourceId: ProceduralModelSourceId,
  generatedComponents: readonly string[],
): ProceduralModelSourceComponentReport {
  const expected = new Set<string>(PROCEDURAL_MODEL_SOURCES[sourceId].components)
  const counts = new Map<string, number>()
  for (const component of generatedComponents) if (component) counts.set(component, (counts.get(component) ?? 0) + 1)
  return {
    sourceId,
    missing: [...expected].filter((component) => !counts.has(component)),
    unregistered: [...counts.keys()].filter((component) => !expected.has(component)),
    duplicate: [...counts].filter(([, count]) => count > 1).map(([component]) => component),
  }
}
export interface ProceduralModelSourceRef {
  format: 'procedural'
  id: ProceduralModelSourceId
  revision?: number
}

export function isProceduralModelSourceId(value: unknown): value is ProceduralModelSourceId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PROCEDURAL_MODEL_SOURCES, value)
}

export function isRuntimeModelComponent(source: string, component: string): boolean {
  return isProceduralModelSourceId(source) && RUNTIME_MODEL_COMPONENTS[source].has(component)
}
