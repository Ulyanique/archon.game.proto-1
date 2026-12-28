import { add, dot, faceNormal, scale, type PolyMesh } from './poly-mesh'
import { extrudeFaces, moveVertices, type MeshEdit } from './operations'

/**
 * «Тяни-толкай»: если стенки вокруг грани перпендикулярны ей, грань просто сдвигается и
 * лишних рёбер не появляется; иначе грань выдавливается. `force` всегда создаёт новый объём.
 */
export function pushFace(mesh: PolyMesh, face: number, amount: number, force = false): MeshEdit {
  if (Math.abs(amount) < 1e-6) return { mesh, faces: [face] }
  const normal = faceNormal(mesh, face), own = new Set(mesh.f[face])
  let neighbours = 0
  const straight = mesh.f.every((loop, index) => {
    if (index === face || !loop.some((vertex) => own.has(vertex))) return true
    neighbours++
    return Math.abs(dot(faceNormal(mesh, index), normal)) < 1e-3
  })
  if (!force && neighbours > 0 && straight) return { mesh: moveVertices(mesh, own, (point) => add(point, scale(normal, amount))), faces: [face] }
  return extrudeFaces(mesh, [face], amount)
}
