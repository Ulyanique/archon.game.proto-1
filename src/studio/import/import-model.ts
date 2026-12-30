import * as THREE from 'three'
import { geometryToPoly } from '../../engine/mesh/to-geometry'
import { mergeMeshes, weld, MAX_MESH_FACES, type PolyMesh } from '../../engine/mesh/poly-mesh'
import { baseObject, uniqueId } from '../../engine/scene/create'
import { buildGraph } from '../../engine/material-graph/presets'
import { loadModelAsset } from '../../project/models'
import { projectStorage } from '../../project/storage'
import { wrapMeshLOD } from '../../utils/lod'
import type { NewObject } from '../state/commands'
import { fileId } from '../state/session'
import { edit, objectById, studio, toast } from '../state/store'
import { formatOf, isZUp } from './formats'

const LARGEST = 12
/** Размер и опора: модель стоит на полу и имеет правдоподобный масштаб, даже если автор работал в миллиметрах. */
function normalize(source: THREE.Object3D, file: string): { root: THREE.Group; note: string } {
  const root = new THREE.Group()
  root.add(source)
  if (isZUp(file)) source.rotation.x -= Math.PI / 2
  root.updateMatrixWorld(true)
  let box = new THREE.Box3().setFromObject(root)
  if (box.isEmpty()) throw new Error('В файле нет видимой геометрии')
  const largest = Math.max(...box.getSize(new THREE.Vector3()).toArray())
  const factor = largest > 400 ? 0.001 : largest > LARGEST * 3 ? 0.01 : largest < 0.01 ? 100 : 1
  if (factor !== 1) { source.scale.multiplyScalar(factor); source.position.multiplyScalar(factor); root.updateMatrixWorld(true); box = new THREE.Box3().setFromObject(root) }
  const center = box.getCenter(new THREE.Vector3())
  source.position.add(new THREE.Vector3(-center.x, -box.min.y, -center.z))
  root.updateMatrixWorld(true)
  return { root, note: factor === 1 ? '' : ` Масштаб ×${factor}: единицы файла приведены к метрам.` }
}
async function pack(root: THREE.Object3D): Promise<ArrayBuffer> {
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js')
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return
    const convert = (material: THREE.Material) => {
      if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshBasicMaterial) return material
      const old = material as THREE.MeshPhongMaterial
      return new THREE.MeshStandardMaterial({ name: old.name, color: old.color, map: old.map, normalMap: old.normalMap, emissive: old.emissive, emissiveMap: old.emissiveMap, roughness: old.shininess ? THREE.MathUtils.clamp(1 - Math.sqrt(old.shininess / 200), 0.15, 0.95) : 0.8, transparent: old.transparent, opacity: old.opacity, side: old.side, vertexColors: old.vertexColors })
    }
    node.material = Array.isArray(node.material) ? node.material.map(convert) : convert(node.material)
  })
  // LOD генерируется при упаковке и едет в том же GLB (узлы __lodN_дистанция):
  // игра и студия восстанавливают уровни при загрузке, см. utils/lod.ts.
  await wrapMeshLOD(root)
  return await new GLTFExporter().parseAsync(root, { binary: true, maxTextureSize: 4096 }) as ArrayBuffer
}

/** Любой поддерживаемый формат превращается в GLB проекта: игра знает только один формат. */
export async function importModel(files: readonly File[]): Promise<NewObject | null> {
  const main = files.find((file) => formatOf(file.name))
  if (!main) { toast('Формат не поддерживается', 'error'); return null }
  const urls = new Map(files.map((file) => [file.name.toLowerCase(), URL.createObjectURL(file)]))
  try {
    toast(`Импорт «${main.name}»…`)
    const resolve = (url: string) => urls.get(decodeURIComponent(url).split(/[\\/]/).pop()!.toLowerCase()) ?? url
    const { root, note } = normalize(await formatOf(main.name)!.parse(await main.arrayBuffer(), resolve), main.name)
    const name = main.name.replace(/\.[^.]+$/, ''), id = uniqueId(fileId(name), new Set(studio().document!.assets.map((item) => item.id)))
    await projectStorage.saveAsset(id, await pack(root))
    edit('Импорт модели', (draft) => { draft.assets.push({ id, name, source: main.name, license: 'не указана' }) })
    if (note) toast(`«${name}».${note}`)
    return { object: { ...baseObject('', name.slice(0, 80), 'model'), asset: id, body: 'static' } }
  } catch (error) { toast(`«${main.name}» не импортирован: ${error instanceof Error ? error.message : String(error)}`, 'error'); return null } finally { for (const url of urls.values()) URL.revokeObjectURL(url) }
}

/** Импортированная модель становится редактируемой сеткой; цвета материалов переносятся в графы, картинки — нет. */
export async function makeModelEditable(id: string) {
  const { document } = studio(), object = objectById(document, id)
  if (!document || object?.kind !== 'model') return
  try {
    const model = await loadModelAsset(object.asset!), parts: PolyMesh[] = [], colors: { name: string; color: string; roughness: number; metalness: number; textured: boolean }[] = [], slots = new Map<string, number>()
    model.updateWorldMatrix(true, true)
    model.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return
      const list = (Array.isArray(node.material) ? node.material : [node.material]) as THREE.MeshStandardMaterial[]
      const slot = (material: THREE.MeshStandardMaterial) => { if (!slots.has(material.uuid)) { slots.set(material.uuid, slots.size); colors.push({ name: material.name || `${object.name} ${slots.size}`, color: `#${material.color?.getHexString() ?? 'b0aca2'}`, roughness: material.roughness ?? 0.8, metalness: material.metalness ?? 0, textured: !!material.map }) } return slots.get(material.uuid)! }
      const poly = geometryToPoly(node.geometry as THREE.BufferGeometry, node.matrixWorld), groups = node.geometry.groups
      poly.m = poly.f.map((_, face) => { const group = list.length > 1 ? groups.find((item: { start: number; count: number }) => face * 3 >= item.start && face * 3 < item.start + item.count) : null; return slot(list[group?.materialIndex ?? 0]) })
      parts.push(poly)
    })
    const total = parts.reduce((sum, part) => sum + part.f.length, 0)
    if (total > MAX_MESH_FACES) return toast(`Слишком плотная модель: ${total.toLocaleString('ru')} граней при пределе ${MAX_MESH_FACES.toLocaleString('ru')}`, 'error')
    const mesh = weld(mergeMeshes(parts), 1e-4)
    edit('Сделать редактируемой', (draft) => {
      const target = draft.objects.find((item) => item.id === id)!, key = uniqueId(id, new Set(Object.keys(draft.meshes))), used = new Set(draft.materials.map((item) => item.id))
      target.slots = colors.map((item) => { const material = uniqueId(fileId(item.name), used); used.add(material); draft.materials.push({ id: material, name: item.name.slice(0, 80), graph: buildGraph({ out: ['output.surface', 0, 0, { color: item.color, roughness: item.roughness, metalness: item.metalness, depth: 0, variation: 0.05 }] }) }); return material })
      target.kind = 'mesh'; target.mesh = key; draft.meshes[key] = mesh
      delete target.asset
    })
    toast(colors.some((item) => item.textured) ? 'Модель стала сеткой. Картинки-текстуры заменены цветами: назначьте материалы' : 'Модель стала редактируемой сеткой')
  } catch (error) { toast(error instanceof Error ? error.message : String(error), 'error') }
}

/** Модель из игры становится файлом проекта: её можно масштабировать, красить и редактировать как любую другую. */
export async function adoptGameModel(source: string, name: string): Promise<NewObject | null> {
  const id = fileId(`game-${source}`)
  try {
    if (!studio().document!.assets.some((item) => item.id === id)) {
      const { loadRuntimeModelPreview } = await import('../../../tools/level-editor-model-catalog')
      const { root } = await loadRuntimeModelPreview(source)
      // Источники света модели не переносятся: в сцене свет — отдельные объекты.
      const lights: THREE.Object3D[] = []
      root.traverse((node) => { if (node instanceof THREE.Light) lights.push(node) })
      for (const node of lights) node.removeFromParent()
      await projectStorage.saveAsset(id, await pack(root))
      edit('Модель игры', (draft) => { draft.assets.push({ id, name, source: `игра: ${source}`, license: 'ARCHON (собственный)' }) })
    }
    return { object: { ...baseObject('', name.slice(0, 80), 'model'), asset: id, body: 'static' } }
  } catch (error) { toast(`«${name}» не добавлена: ${error instanceof Error ? error.message : String(error)}`, 'error'); return null }
}
