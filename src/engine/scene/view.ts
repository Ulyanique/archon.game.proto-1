import * as THREE from 'three'
import type { MaterialBaker } from '../material-graph/bake'
import { GraphMaterial } from '../material-graph/material'
import { polyToGeometry, type PolyGeometry } from '../mesh/to-geometry'
import { tuneLampShadow } from './lamp-shadow'
import { objectMesh, shapeSource } from './shape'
import type { ActorShape, SceneDocument, SceneMaterial, SceneObject, Vec3 } from './types'

export type ModelLoader = (asset: string) => Promise<THREE.Object3D>
export interface SceneViewOptions {
  baker: MaterialBaker | null
  loadModel: ModelLoader
  textureSize?: number
  /** Повторы статичных объектов рисуются одним вызовом. Включено в игре, выключено в редакторе. */
  batch?: (object: SceneObject) => boolean
  /** Вид персонажей и предметов в редакторе. В игре их создаёт сам движок, поэтому там не задаётся. */
  loadActor?: (actor: ActorShape) => Promise<THREE.Object3D>
  onModel?: (id: string, error?: string) => void
}
export interface ObjectView {
  source: SceneObject
  shape: unknown
  root: THREE.Object3D
  mesh: THREE.Mesh | null
  poly: PolyGeometry | null
  light: THREE.PointLight | THREE.SpotLight | null
  model: THREE.Object3D | null
  batched: boolean
}
interface SharedGeometry { data: PolyGeometry; users: number }

const RAD = Math.PI / 180
const FALLBACK = () => new THREE.MeshStandardMaterial({ name: 'scene:default', color: '#8d8a84', roughness: 0.85 })
export function applyTransform(target: THREE.Object3D, position: Vec3, rotation: Vec3, scale: Vec3) {
  target.position.set(...position)
  target.rotation.set(rotation[0] * RAD, rotation[1] * RAD, rotation[2] * RAD, 'YXZ')
  target.scale.set(...scale)
}

/**
 * Представление сцены в Three.js. `sync` сравнивает документы по ссылкам и меняет только то,
 * что действительно изменилось: правка одного объекта не перестраивает остальные.
 */
export class SceneView {
  readonly root = new THREE.Group()
  readonly objects = new Map<string, ObjectView>()
  private readonly materials = new Map<string, { source: SceneMaterial; material: GraphMaterial }>()
  private readonly geometries = new Map<unknown, SharedGeometry>()
  private readonly fallback = FALLBACK()
  private readonly batches: THREE.InstancedMesh[] = []
  private document: SceneDocument | null = null
  readonly errors = new Map<string, string>()

  constructor(private readonly options: SceneViewOptions) { this.root.name = 'scene' }

  sync(document: SceneDocument) {
    if (document === this.document) return
    const previous = this.document
    this.document = document
    if (previous?.materials !== document.materials) this.syncMaterials(document)
    if (previous?.objects !== document.objects || previous?.meshes !== document.meshes || previous?.materials !== document.materials) this.syncObjects(document)
  }

  material(id: string | undefined): THREE.Material { return (id && this.materials.get(id)?.material) || this.fallback }
  graphMaterial(id: string): GraphMaterial | undefined { return this.materials.get(id)?.material }

  private syncMaterials(document: SceneDocument) {
    const alive = new Set<string>()
    for (const source of document.materials) {
      alive.add(source.id)
      const current = this.materials.get(source.id)
      if (current?.source.graph === source.graph) { current.source = source; continue }
      try {
        if (current) { current.material.setGraph(source.graph); current.source = source }
        else this.materials.set(source.id, { source, material: new GraphMaterial(source.graph, { baker: this.options.baker, ...(this.options.textureSize ? { size: this.options.textureSize } : {}) }) })
        this.errors.delete(`material:${source.id}`)
      } catch (error) { this.errors.set(`material:${source.id}`, error instanceof Error ? error.message : String(error)) }
    }
    for (const [id, entry] of this.materials) if (!alive.has(id)) { entry.material.dispose(); this.materials.delete(id) }
  }

  private syncObjects(document: SceneDocument) {
    const alive = new Set(document.objects.map((item) => item.id))
    for (const id of [...this.objects.keys()]) if (!alive.has(id)) this.remove(id)
    for (const source of document.objects) {
      const shape = shapeSource(document, source)
      let view = this.objects.get(source.id)
      if (view && (view.source.kind !== source.kind || view.shape !== shape)) {
        // Форма меняется чаще всего при перетаскивании вершин: корень сохраняется вместе с выделением.
        this.clearShape(view)
        view.shape = shape
        view.source = source
        this.buildShape(document, view)
      } else if (!view) {
        view = { source, shape, root: new THREE.Group(), mesh: null, poly: null, light: null, model: null, batched: false }
        view.root.userData.sceneId = source.id
        view.root.name = source.name
        this.objects.set(source.id, view)
        this.buildShape(document, view)
        this.apply(view, source)
        continue
      }
      if (view.source !== source || view.mesh) this.apply(view, source)
    }
    for (const view of this.objects.values()) {
      const parent = (view.source.parent && this.objects.get(view.source.parent)?.root) || this.root
      if (view.root.parent !== parent) parent.add(view.root)
    }
    this.root.updateMatrixWorld(true)
    this.rebuildBatches()
  }

  private buildShape(document: SceneDocument, view: ObjectView) {
    const { source } = view
    const key = `object:${source.id}`
    this.errors.delete(key)
    if (source.kind === 'model') { void this.loadModel(view, () => this.options.loadModel(source.asset!)); return }
    if (source.kind === 'actor') { const load = this.options.loadActor; if (load) void this.loadModel(view, () => load(source.actor!)); return }
    if (source.kind === 'light') return
    try {
      let shared = view.shape ? this.geometries.get(view.shape) : undefined
      if (!shared) {
        const mesh = objectMesh(document, source)
        if (!mesh) return
        shared = { data: polyToGeometry(mesh), users: 0 }
        this.geometries.set(view.shape, shared)
      }
      shared.users++
      view.poly = shared.data
      view.mesh = new THREE.Mesh(shared.data.geometry)
      view.mesh.userData.sceneId = source.id
      view.mesh.castShadow = view.mesh.receiveShadow = true
      view.root.add(view.mesh)
    } catch (error) { this.errors.set(key, error instanceof Error ? error.message : String(error)) }
  }

  private async loadModel(view: ObjectView, load: () => Promise<THREE.Object3D>) {
    const { shape } = view
    try {
      const model = await load()
      if (this.objects.get(view.source.id) !== view || view.shape !== shape) return
      model.traverse((node) => { if (node instanceof THREE.Mesh) { node.castShadow = node.receiveShadow = true; node.userData.sceneId = view.source.id } })
      view.model = model
      view.root.add(model)
      model.updateWorldMatrix(true, true)
      this.options.onModel?.(view.source.id)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      this.errors.set(`object:${view.source.id}`, message)
      this.options.onModel?.(view.source.id, message)
    }
  }

  private apply(view: ObjectView, source: SceneObject) {
    view.source = source
    view.root.name = source.name
    applyTransform(view.root, source.position, source.rotation, source.scale)
    view.root.visible = !source.hidden
    if (view.mesh && view.poly) {
      const list = view.poly.slots.map((slot) => this.material(source.slots?.[slot] || source.slots?.[0]))
      view.mesh.material = list.length > 1 ? list : list[0]
      view.mesh.castShadow = !list.every((material) => material.transparent)
    }
    if (source.kind === 'light') this.applyLight(view, source)
  }

  private applyLight(view: ObjectView, source: SceneObject) {
    const shape = source.light!
    const wrong = view.light && (shape.type === 'spot') !== view.light instanceof THREE.SpotLight
    if (wrong) { view.light!.removeFromParent(); view.light!.dispose(); view.light = null }
    if (!view.light) {
      view.light = shape.type === 'spot' ? new THREE.SpotLight() : new THREE.PointLight()
      tuneLampShadow(view.light)
      if (view.light instanceof THREE.SpotLight) { view.light.target.position.set(0, -1, 0); view.light.add(view.light.target); view.light.penumbra = 0.45 }
      view.root.add(view.light)
    }
    const light = view.light
    light.color.set(shape.color)
    light.intensity = shape.intensity
    light.distance = shape.range
    light.decay = 2
    light.castShadow = shape.shadow
    light.shadow.camera.far = shape.range
    if (light instanceof THREE.SpotLight) light.angle = (shape.angle / 2) * RAD
  }

  /** Одинаковая сетка, материалы и отсутствие логики — значит один вызов отрисовки на всех. */
  private rebuildBatches() {
    for (const batch of this.batches.splice(0)) { batch.removeFromParent(); batch.dispose() }
    const allowed = this.options.batch
    if (!allowed) return
    const groups = new Map<PolyGeometry, Map<string, ObjectView[]>>()
    for (const view of this.objects.values()) {
      if (view.mesh) view.mesh.visible = true
      view.batched = false
      if (!view.mesh || !view.poly || view.source.hidden || !allowed(view.source) || view.root.matrixWorld.determinant() <= 0) continue
      const byMaterial = groups.get(view.poly) ?? new Map<string, ObjectView[]>()
      groups.set(view.poly, byMaterial)
      const key = (Array.isArray(view.mesh.material) ? view.mesh.material : [view.mesh.material]).map((material) => material.uuid).join()
      byMaterial.set(key, [...(byMaterial.get(key) ?? []), view])
    }
    for (const byMaterial of groups.values()) for (const views of byMaterial.values()) {
      if (views.length < 3) continue
      const first = views[0].mesh!
      const batch = new THREE.InstancedMesh(first.geometry, first.material, views.length)
      views.forEach((view, index) => { batch.setMatrixAt(index, view.root.matrixWorld); view.mesh!.visible = false; view.batched = true })
      batch.castShadow = first.castShadow
      batch.receiveShadow = true
      batch.computeBoundingSphere()
      this.batches.push(batch)
      this.root.add(batch)
    }
  }
  get batchCount() { return this.batches.length }

  private clearShape(view: ObjectView) {
    if (view.mesh) {
      view.mesh.removeFromParent()
      const shared = this.geometries.get(view.shape)
      if (shared && --shared.users <= 0) { shared.data.geometry.dispose(); this.geometries.delete(view.shape) }
      view.mesh = null
      view.poly = null
    }
    if (view.model) { view.model.removeFromParent(); view.model = null }
    if (view.light) { view.light.removeFromParent(); view.light.dispose(); view.light = null }
  }
  private remove(id: string) {
    const view = this.objects.get(id)
    if (!view) return
    this.clearShape(view)
    for (const child of [...view.root.children]) if (child.userData.sceneId) this.root.add(child)
    view.root.removeFromParent()
    this.objects.delete(id)
    this.errors.delete(`object:${id}`)
  }
  dispose() {
    for (const batch of this.batches.splice(0)) batch.dispose()
    for (const id of [...this.objects.keys()]) this.remove(id)
    for (const { material } of this.materials.values()) material.dispose()
    this.materials.clear()
    this.fallback.dispose()
    this.root.removeFromParent()
    this.document = null
  }
}
