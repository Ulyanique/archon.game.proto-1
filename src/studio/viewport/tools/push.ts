import * as THREE from 'three'
import { edgeKey, faceNormal, parseEdge, type PolyMesh } from '../../../engine/mesh/poly-mesh'
import { pushFace } from '../../../engine/mesh/push'
import { triangulateLoop } from '../../../engine/mesh/triangulate'
import { convertToMesh, setMesh } from '../../state/commands'
import { objectById, setStudio, settle, studio } from '../../state/store'
import { Preview } from './preview'
import type { ToolContext, ViewportTool } from './types'

/** «Тяни-толкай» из SketchUp: любая грань любого построенного объекта, без входа в режим правки. */
export class PushTool implements ViewportTool {
  hint = 'Тяните грань · Ctrl — новый объём · Shift — без шага'
  private readonly preview: Preview
  private drag: { id: string; face: number; base: PolyMesh; origin: THREE.Vector3; axis: THREE.Vector3; scale: number; force: boolean; from: number } | null = null
  constructor(private readonly context: ToolContext) { this.preview = new Preview(context.overlay, context.invalidate) }

  private highlight(id: string, face: number) {
    const item = this.context.view.objects.get(id), { document } = studio(), object = objectById(document, id)
    const mesh = object?.mesh ? document!.meshes[object.mesh] : undefined
    if (!item) return
    if (mesh?.f[face]) {
      const loop = mesh.f[face], world = (index: number) => new THREE.Vector3(...mesh.v[index]).applyMatrix4(item.root.matrixWorld)
      this.preview.triangles(triangulateLoop(loop.map((index) => mesh.v[index]), faceNormal(mesh, face)).flat().map((index) => world(loop[index])), loop.flatMap((index, at) => parseEdge(edgeKey(index, loop[(at + 1) % loop.length])).map(world)))
      return
    }
    const poly = item.poly, position = poly?.geometry.getAttribute('position'), index = poly?.geometry.index
    if (!poly || !position || !index) return
    const points: THREE.Vector3[] = []
    poly.triangleFace.forEach((owner, triangle) => { if (owner === face) for (let i = 0; i < 3; i++) points.push(new THREE.Vector3().fromBufferAttribute(position, index.getX(triangle * 3 + i)).applyMatrix4(item.root.matrixWorld)) })
    this.preview.triangles(points, [])
  }
  /** Положение луча вдоль оси грани — ближайшая точка двух прямых. */
  private along(origin: THREE.Vector3, axis: THREE.Vector3): number {
    const ray = this.context.picker.raycaster.ray, w = origin.clone().sub(ray.origin), b = axis.dot(ray.direction), denominator = 1 - b * b
    return Math.abs(denominator) < 1e-4 ? 0 : (b * ray.direction.dot(w) - axis.dot(w)) / denominator
  }
  move(event: PointerEvent) {
    this.context.picker.aim(event)
    if (!this.drag) {
      const hit = this.context.picker.surface()
      if (hit?.face == null) { this.preview.hide(); return setStudio({ hint: this.hint }) }
      return this.highlight(hit.id, hit.face)
    }
    const { origin, axis, from, scale, base, face, force, id } = this.drag, step = studio().snap && !event.shiftKey ? 0.05 : 0.001
    const amount = Math.round((this.along(origin, axis) - from) / step) * step
    setStudio({ hint: `${amount >= 0 ? '+' : ''}${amount.toFixed(3)} м` })
    setMesh(id, pushFace(base, face, amount / scale, force).mesh, 'Тяни-толкай', 'push')
    this.highlight(id, face)
  }
  down(event: PointerEvent) {
    this.context.picker.aim(event)
    const hit = this.context.picker.surface()
    if (hit?.face == null || !convertToMesh(hit.id)) return
    const { document } = studio(), object = objectById(document, hit.id)!, base = document!.meshes[object.mesh!]
    if (!base?.f[hit.face]) return
    const world = this.context.view.objects.get(hit.id)!.root.matrixWorld, normal = new THREE.Vector3(...faceNormal(base, hit.face))
    // Масштаб объекта учитывается: смещение на экране равно метрам в мире.
    const axis = normal.clone().transformDirection(new THREE.Matrix4().copy(world).invert().transpose()), scale = Math.max(1e-6, normal.clone().applyMatrix3(new THREE.Matrix3().setFromMatrix4(world)).dot(axis))
    this.drag = { id: hit.id, face: hit.face, base, origin: hit.point.clone(), axis, scale, force: event.ctrlKey || event.metaKey, from: this.along(hit.point, axis) }
    setStudio({ selection: [hit.id] })
  }
  up() { if (!this.drag) return; this.drag = null; settle(); setStudio({ hint: this.hint }) }
  cancel() { if (this.drag) this.up(); this.preview.hide() }
}
