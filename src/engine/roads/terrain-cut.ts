import { hasRoadTunnels } from './network'
import { tunnelOpening } from './earthworks'
/** Same triangle mask is used for rendering and physics. pad covers the 2 m terrain tessellation. */
export function clipTunnelTerrain(vertices: Float32Array, index: Uint32Array, opening = tunnelOpening) {
  if (opening === tunnelOpening && !hasRoadTunnels()) return index
  const out: number[] = []
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3,
      b = index[i + 1] * 3,
      c = index[i + 2] * 3
    const x = (vertices[a] + vertices[b] + vertices[c]) / 3,
      y = (vertices[a + 1] + vertices[b + 1] + vertices[c + 1]) / 3,
      z = (vertices[a + 2] + vertices[b + 2] + vertices[c + 2]) / 3
    if (!opening(x, y, z, 1.5)) out.push(index[i], index[i + 1], index[i + 2])
  }
  return new Uint32Array(out)
}
