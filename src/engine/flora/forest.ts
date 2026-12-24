import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mat, type MatId } from '../materials'
import type { Spec } from '../sites'
import { floraModel, type FloraKind } from './trunk'

/** Дальше этого расстояния дерево рисуется упрощённым; тени от него уже не видны. */
const NEAR = 84
/** Списки пересобираются, когда игрок прошёл столько метров: порог детализации сам по себе мягкий. */
const STEP = 10

interface Plant { model: string; kind: FloraKind; variant: number; x: number; z: number; matrix: Float32Array }
interface Pool { meshes: THREE.InstancedMesh[]; capacity: number }

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0)

/**
 * Все деревья загруженного мира одним набором: по нескольку вызовов отрисовки на вид, сколько бы
 * чанков ни было вокруг. Чанк только сообщает, что в нём растёт, и ничего не строит сам.
 */
export class Forest {
  private readonly group = new THREE.Group()
  private readonly chunks = new Map<string, Plant[]>()
  private readonly pools = new Map<string, Pool>()
  private readonly geometries = new Map<string, { mat: MatId; geometry: THREE.BufferGeometry }[]>()
  private shadows = false
  private dirty = false
  private readonly built = new THREE.Vector2(Infinity, Infinity)
  constructor(private readonly root: THREE.Object3D) {
    this.group.name = 'forest'
  }
  get size() { let total = 0; for (const list of this.chunks.values()) total += list.length; return total }

  add(key: string, specs: readonly Spec[]) {
    const list: Plant[] = []
    for (const spec of specs) if (spec.k === 'flora') {
      _m.compose(_p.set(spec.x, spec.y, spec.z), _q.setFromAxisAngle(UP, spec.ry), _s.setScalar(spec.size))
      list.push({ model: `${spec.kind}:${spec.variant}`, kind: spec.kind, variant: spec.variant, x: spec.x, z: spec.z, matrix: new Float32Array(_m.elements) })
    }
    if (!list.length) return
    this.chunks.set(key, list)
    this.dirty = true
  }
  remove(key: string) {
    if (!this.chunks.delete(key)) return
    this.dirty = true
    if (!this.chunks.size) this.group.removeFromParent()
  }
  setShadows(shadows: boolean) {
    this.shadows = shadows
    for (const [key, pool] of this.pools) for (const mesh of pool.meshes) mesh.castShadow = shadows && key.endsWith(':near')
  }

  update(x: number, z: number) {
    // Без деревьев группы в сцене нет: закрытый бункер и пустой мир остаются чистыми.
    if (!this.chunks.size) this.group.removeFromParent()
    else if (this.group.parent !== this.root) this.root.add(this.group)
    this.group.visible = this.chunks.size > 0
    if (!this.dirty && Math.hypot(x - this.built.x, z - this.built.y) < STEP) return
    this.dirty = false
    this.built.set(x, z)
    const sorted = new Map<string, Plant[]>()
    for (const list of this.chunks.values()) for (const plant of list) {
      const key = `${plant.model}:${Math.hypot(plant.x - x, plant.z - z) < NEAR ? 'near' : 'far'}`, known = sorted.get(key)
      if (known) known.push(plant); else sorted.set(key, [plant])
    }
    for (const [key, pool] of this.pools) if (!sorted.has(key)) for (const mesh of pool.meshes) { mesh.count = 0; mesh.visible = false }
    for (const [key, list] of sorted) this.fill(this.pool(key, list[0]!, list.length), list)
  }
  hide() { this.group.visible = false }

  private fill(pool: Pool, list: readonly Plant[]) {
    for (const mesh of pool.meshes) {
      const array = mesh.instanceMatrix.array as Float32Array
      list.forEach((plant, i) => array.set(plant.matrix, i * 16))
      mesh.count = list.length
      mesh.visible = true
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0, list.length * 16)
      mesh.instanceMatrix.needsUpdate = true
    }
  }
  private pool(key: string, { kind, variant }: Plant, need: number): Pool {
    const known = this.pools.get(key)
    if (known && known.capacity >= need) return known
    if (known) this.free(known)
    const near = key.endsWith(':near'), capacity = Math.max(16, Math.ceil(need * 1.5)), parts = this.parts(key, kind, variant, !near)
    const meshes = parts.map(({ mat: id, geometry }) => {
      const mesh = new THREE.InstancedMesh(geometry, mat(id), capacity)
      mesh.name = `forest:${key}`
      // Деревья стоят вокруг игрока со всех сторон: общая сфера отсечения всегда была бы в кадре.
      mesh.frustumCulled = false
      mesh.receiveShadow = true
      mesh.userData.cast = near
      mesh.castShadow = this.shadows && near
      if (!near) mesh.userData.contactAO = false
      this.group.add(mesh)
      return mesh
    })
    const pool: Pool = { meshes, capacity }
    this.pools.set(key, pool)
    return pool
  }
  /** Ветки одного дерева сливаются по материалу: вызовов столько, сколько материалов. */
  private parts(key: string, kind: FloraKind, variant: number, coarse: boolean) {
    const known = this.geometries.get(key)
    if (known) return known
    const byMat = new Map<MatId, THREE.BufferGeometry[]>()
    for (const { mat: id, geometry } of floraModel(kind, variant, coarse).parts) byMat.set(id, [...(byMat.get(id) ?? []), geometry])
    const out = [...byMat].map(([id, list]) => ({ mat: id, geometry: mergeGeometries(list, false)! }))
    this.geometries.set(key, out)
    return out
  }
  private free(pool: Pool) { for (const mesh of pool.meshes) { this.group.remove(mesh); mesh.dispose() } }
  dispose() {
    for (const pool of this.pools.values()) this.free(pool)
    for (const list of this.geometries.values()) for (const { geometry } of list) geometry.dispose()
    this.pools.clear(); this.geometries.clear(); this.chunks.clear()
    this.group.removeFromParent()
  }
}
