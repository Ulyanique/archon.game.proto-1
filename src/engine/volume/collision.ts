/**
 * Коллизия для объёмной геометрии: поверхность из Surface Nets становится статическим trimesh
 * в том же физическом мире, что и остальной ландшафт. Своего Rapier-кода здесь нет:
 * используется `Physics.staticTrimesh`, как и для остальных статических мешей.
 */
import { RAPIER, type Owner, type Physics } from '../physics'
import type { SurfaceMesh } from './surface-nets'

export function addVolumeCollider(physics: Physics, mesh: SurfaceMesh, owner: Owner = { kind: 'static' }): RAPIER.Collider | null {
  if (mesh.indices.length === 0) return null
  if (mesh.indices.length % 3 !== 0) throw new Error('коллизия: индексы не образуют треугольники')
  if (mesh.positions.length % 3 !== 0) throw new Error('коллизия: вершины не образуют тройки координат')
  return physics.staticTrimesh(mesh.positions, mesh.indices, owner, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES)
}
