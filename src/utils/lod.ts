import * as THREE from 'three'
import { SimplifyModifier } from 'three/examples/jsm/modifiers/SimplifyModifier.js'

/**
 * LOD из файла: при упаковке модели в GLB плотные меши получают уровни
 * детализации (SimplifyModifier, 35% и 12% вершин), дистанции — от размера
 * меша в метрах. GLTF не знает LOD, поэтому уровни едут обычными узлами
 * `имя__lodN_дистанция` под узлом-обёрткой с именем меша и его трансформом;
 * при загрузке (`restoreLOD`) обёртка собирается обратно в THREE.LOD.
 * Игра и студия делят один загрузчик `project/models.ts`, поэтому уровни
 * восстанавливаются в обоих. Коллайдер строится только по уровню 0
 * (см. collisionMesh в engine/scene/bodies.ts).
 *
 * Сознательно пропущены: скиннинг и морфы (упрощение ломает привязку),
 * меши уже в нашей конвенции (повторная упаковка своего GLB), мелкие меши —
 * им LOD не окупается.
 */

/** Ниже порога треугольников упрощение не даёт выигрыша, а только риск. */
export const LOD_MIN_TRIANGLES = 1500

const LOD_LEVELS: ReadonlyArray<{ ratio: number; distanceScale: number }> = [
  { ratio: 0.35, distanceScale: 4 },
  { ratio: 0.12, distanceScale: 10 },
]

/** `база__lod1_366` → база, уровень 1, дистанция 36.6 м (дециметры целым числом:
 *  GLTFLoader срезает точку из имён узлов, целое переживает круг без изменений). */
export const LOD_NAME = /^(.*)__lod(\d+)_([0-9]+)$/

export function triangleCount(geometry: THREE.BufferGeometry): number {
  const position = geometry.getAttribute('position')
  if (!position) return 0
  return Math.floor((geometry.index ? geometry.index.count : position.count) / 3)
}

function formatDistance(distance: number): string {
  return String(Math.max(1, Math.round(distance * 10)))
}

function moveChild(parent: THREE.Object3D, child: THREE.Object3D, index: number): void {
  parent.remove(child)
  parent.children.splice(index, 0, child)
  child.parent = parent
}

/**
 * Оборачивает плотные меши дерева в THREE.LOD на месте: трансформ меша
 * переезжает на узел LOD, уровни — с тождественными локальными трансформами.
 * Неудавшееся упрощение возвращает меш как был.
 */
export async function wrapMeshLOD(root: THREE.Object3D): Promise<void> {
  root.updateWorldMatrix(true, true)
  const meshes: THREE.Mesh[] = []
  root.traverse((node) => { if (node instanceof THREE.Mesh) meshes.push(node) })
  const modifier = new SimplifyModifier()
  const size = new THREE.Vector3()
  let unnamed = 0
  for (const mesh of meshes) {
    const parent = mesh.parent
    if (!parent || parent instanceof THREE.LOD) continue
    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) continue
    if (LOD_NAME.test(mesh.name)) continue
    const geometry = mesh.geometry
    if (!geometry?.getAttribute('position')) continue
    if (Object.keys(geometry.morphAttributes).length > 0) continue
    const vertices = geometry.getAttribute('position').count
    if (triangleCount(geometry) < LOD_MIN_TRIANGLES) continue
    const base = mesh.name || `mesh${unnamed++}`
    const diagonal = new THREE.Box3().setFromObject(mesh).getSize(size).length()
    if (!Number.isFinite(diagonal) || diagonal <= 0) continue

    const saved = { name: mesh.name, position: mesh.position.clone(), quaternion: mesh.quaternion.clone(), scale: mesh.scale.clone() }
    const index = parent.children.indexOf(mesh)
    const lod = new THREE.LOD()
    lod.name = base
    lod.position.copy(saved.position)
    lod.quaternion.copy(saved.quaternion)
    lod.scale.copy(saved.scale)
    parent.remove(mesh)
    parent.add(lod)
    moveChild(parent, lod, index)
    mesh.name = `${base}__lod0_0`
    mesh.position.set(0, 0, 0)
    mesh.quaternion.identity()
    mesh.scale.set(1, 1, 1)
    lod.add(mesh)
    lod.addLevel(mesh, 0)
    let previous = vertices
    for (let level = 0; level < LOD_LEVELS.length; level++) {
      const spec = LOD_LEVELS[level]!
      const target = Math.max(24, Math.floor(vertices * spec.ratio))
      if (target >= previous) break
      let simplified: THREE.BufferGeometry
      try {
        // SimplifyModifierNow удаляет count вершин, а не оставляет count.
        simplified = await modifier.modify(geometry, vertices - target)
      } catch {
        break
      }
      const distance = diagonal * spec.distanceScale
      const copy = new THREE.Mesh(simplified, mesh.material)
      copy.name = `${base}__lod${level + 1}_${formatDistance(distance)}`
      copy.castShadow = mesh.castShadow
      copy.receiveShadow = mesh.receiveShadow
      lod.add(copy)
      lod.addLevel(copy, distance)
      previous = target
    }
    if (lod.levels.length < 2) {
      lod.remove(mesh)
      parent.remove(lod)
      mesh.name = saved.name
      mesh.position.copy(saved.position)
      mesh.quaternion.copy(saved.quaternion)
      mesh.scale.copy(saved.scale)
      parent.add(mesh)
      moveChild(parent, mesh, index)
    }
  }
}

/**
 * Собирает узлы `база__lodN_дистанция` обратно в THREE.LOD. Конвертируется
 * только обёртка, целиком состоящая из уровней одного меша с уровнем 0;
 * чужие файлы с похожими именами не трогаем.
 */
export function restoreLOD(root: THREE.Object3D): void {
  const wrappers = new Set<THREE.Object3D>()
  root.traverse((node) => {
    // Уже собранный LOD не пересобираем: его уровни-участники тоже несут суффиксы.
    if (node instanceof THREE.Mesh && LOD_NAME.test(node.name) && node.parent && !(node.parent instanceof THREE.LOD)) wrappers.add(node.parent)
  })
  for (const wrapper of wrappers) {
    const levels: { level: number; distance: number; mesh: THREE.Mesh }[] = []
    let foreign = false
    for (const child of wrapper.children) {
      const match = child instanceof THREE.Mesh ? LOD_NAME.exec(child.name) : null
      if (!match || child.parent !== wrapper) { foreign = true; break }
      levels.push({ level: Number(match[2]), distance: Number(match[3]) / 10, mesh: child as THREE.Mesh })
    }
    if (foreign || levels.length < 2) continue
    if (!levels.every((entry) => entry.mesh.name.startsWith(`${levels[0]!.mesh.name.split('__lod')[0]}__lod`))) continue
    if (!levels.some((entry) => entry.level === 0)) continue
    levels.sort((a, b) => a.distance - b.distance)
    const base = levels[0]!.mesh.name.slice(0, levels[0]!.mesh.name.indexOf('__lod'))
    const lod = new THREE.LOD()
    lod.name = base
    lod.position.copy(wrapper.position)
    lod.quaternion.copy(wrapper.quaternion)
    lod.scale.copy(wrapper.scale)
    for (const entry of levels) {
      wrapper.remove(entry.mesh)
      lod.add(entry.mesh)
      lod.addLevel(entry.mesh, entry.level === 0 ? 0 : entry.distance)
    }
    const grand = wrapper.parent
    if (!grand) continue
    const index = grand.children.indexOf(wrapper)
    grand.remove(wrapper)
    grand.add(lod)
    moveChild(grand, lod, index)
  }
}
