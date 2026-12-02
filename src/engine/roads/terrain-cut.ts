import { hasRoadTunnels } from './network'
import { tunnelOpening } from './earthworks'

/** Same triangle mask is used for rendering and physics. pad covers the 2 m terrain tessellation. */
export function createTunnelTerrainClip(vertices: Float32Array, index: Uint32Array, opening = tunnelOpening) {
  if (opening === tunnelOpening && !hasRoadTunnels()) return null

  const out: number[] = []
  let nextTriangle = 0,
    result: Uint32Array | null = null

  return {
    process(triangleBudget: number) {
      if (result) return true
      const end = Math.min(index.length / 3, nextTriangle + Math.max(1, Math.floor(triangleBudget)))
      for (; nextTriangle < end; nextTriangle++) {
        const offset = nextTriangle * 3,
          a = index[offset] * 3,
          b = index[offset + 1] * 3,
          c = index[offset + 2] * 3,
          x = (vertices[a] + vertices[b] + vertices[c]) / 3,
          y = (vertices[a + 1] + vertices[b + 1] + vertices[c + 1]) / 3,
          z = (vertices[a + 2] + vertices[b + 2] + vertices[c + 2]) / 3
        if (!opening(x, y, z, 1.5)) out.push(index[offset], index[offset + 1], index[offset + 2])
      }
      if (nextTriangle === index.length / 3) result = new Uint32Array(out)
      return result !== null
    },
    get done() {
      return result !== null
    },
    get progress() {
      return { completed: nextTriangle, total: index.length / 3 }
    },
    get result() {
      return result
    },
  }
}

/** Synchronous compatibility facade for explicit callers. */
export function clipTunnelTerrain(vertices: Float32Array, index: Uint32Array, opening = tunnelOpening) {
  const task = createTunnelTerrainClip(vertices, index, opening)
  if (!task) return index
  while (!task.process(4096)) {}
  return task.result!
}
