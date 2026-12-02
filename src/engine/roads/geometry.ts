import type { RoadJunction } from './junctions'
import { naturalHeightAt } from '../terrain/natural'
import type { RoadSegment } from './types'
import { emitRoadJunctionTriangle, emitRoadSegment, type RoadMaterial } from './geometry-steps'

export type { RoadMaterial } from './geometry-steps'
export interface RoadGeometry {
  material: RoadMaterial
  vertices: Float32Array
  indices: Uint32Array
  solid: boolean
}
export type RoadGeometryStepObserver = (phase: string, elapsedMs: number, detail?: string) => void

/** Pure mesh builder shared by renderer, Rapier and synthetic engineering tests. Coordinates are world metres. */
export function* createRoadGeometrySteps(
  segments: readonly RoadSegment[],
  height: (x: number, z: number) => number = naturalHeightAt,
  junctions: readonly RoadJunction[] = [],
  ownsJunction: (j: RoadJunction) => boolean = () => true,
  observer?: RoadGeometryStepObserver,
): Generator<void, RoadGeometry[], void> {
  const data = new Map<RoadMaterial, number[]>()
  const push = (m: RoadMaterial, ...v: number[]) => {
    const a = data.get(m) ?? []
    a.push(...v)
    data.set(m, a)
  }
  const quad = (m: RoadMaterial, a: number[], b: number[], c: number[], d: number[]) =>
    push(m, a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2], a[0], a[1], a[2], d[0], d[1], d[2], c[0], c[1], c[2])

  for (const s of segments) {
    const started = observer ? performance.now() : 0
    const emitted = emitRoadSegment(s, junctions, height, quad, data)
    if (observer) observer(emitted ? 'segment' : 'segment-skip', performance.now() - started, s.id)
    yield
  }
  for (const j of junctions) {
    if (!ownsJunction(j)) {
      if (observer) observer('junction-skip', 0, `${j.x},${j.z}`)
      yield
      continue
    }
    for (let i = 0; i < j.asphalt.length; i++) {
      const started = observer ? performance.now() : 0
      emitRoadJunctionTriangle(j, i, push, quad)
      if (observer) observer('junction-triangle', performance.now() - started, `${j.x},${j.z}:${i}`)
      yield
    }
  }
  const output: RoadGeometry[] = []
  for (const [material, vertices] of data) {
    const started = observer ? performance.now() : 0,
      indices = new Uint32Array(vertices.length / 3)
    for (let i = 0; i < indices.length; i++) indices[i] = i
    output.push({
      material,
      vertices: new Float32Array(vertices),
      indices,
      solid: material !== 'marking',
    })
    if (observer) observer('material-finalize', performance.now() - started, material)
    yield
  }
  return output
}

/** Synchronous facade retained for explicit startup boundaries and equivalence tests. */
export function roadGeometry(
  segments: readonly RoadSegment[],
  height = naturalHeightAt,
  junctions: readonly RoadJunction[] = [],
  ownsJunction: (j: RoadJunction) => boolean = () => true,
): RoadGeometry[] {
  const steps = createRoadGeometrySteps(segments, height, junctions, ownsJunction)
  let result = steps.next()
  while (!result.done) result = steps.next()
  return result.value
}
