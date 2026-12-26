import * as THREE from 'three'
import { drawRectOnFace } from '../../../engine/mesh/operations'
import type { Point } from '../../../engine/mesh/poly-mesh'
import { boxMesh } from '../../../engine/mesh/primitives'
import { triangulateWithHole } from '../../../engine/mesh/triangulate'
import { baseObject } from '../../../engine/scene/create'
import { addObject, convertToMesh, setMesh } from '../../state/commands'
import { objectById, setStudio, studio, toast } from '../../state/store'
import { Preview } from './preview'
import type { ToolContext, ViewportTool } from './types'

const THICKNESS = 0.1
/** Прямоугольник: на пустом месте начинает новый объём, на грани объекта (Ctrl) — режет её. Дальше — «тяни-толкай». */
export class DrawTool implements ViewportTool {
  hint = 'Тяните прямоугольник · Ctrl — вырезать контур на грани объекта'
  private readonly preview: Preview
  private start: { point: THREE.Vector3; normal: THREE.Vector3; u: THREE.Vector3; w: THREE.Vector3; id: string | null; face: number | null } | null = null
  private size: [number, number] = [0, 0]
  constructor(private readonly context: ToolContext) { this.preview = new Preview(context.overlay, context.invalidate) }
  down(event: PointerEvent) {
    this.context.picker.aim(event)
    const hit = this.context.picker.surface(), point = hit?.point ?? this.context.picker.ground()
    if (!point) return
    const normal = hit?.normal.clone() ?? new THREE.Vector3(0, 1, 0)
    if (Math.abs(normal.y) > 0.9) { normal.set(0, Math.sign(normal.y), 0) }
    const u = Math.abs(normal.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0).cross(normal).normalize(), w = normal.clone().cross(u)
    if (studio().snap && Math.abs(normal.y) > 0.9) point.set(Math.round(point.x * 10) / 10, Math.round(point.y * 1e4) / 1e4, Math.round(point.z * 10) / 10)
    const cut = !!hit && (event.ctrlKey || event.metaKey)
    this.start = { point: point.clone(), normal, u, w, id: cut ? hit.id : null, face: cut ? hit.face : null }
    this.size = [0, 0]
  }
  move(event: PointerEvent) {
    if (!this.start) return
    const { point, normal, u, w } = this.start
    this.context.picker.aim(event)
    const at = this.context.picker.raycaster.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(normal, point), new THREE.Vector3())
    if (!at) return
    const delta = at.sub(point), step = studio().snap && !event.shiftKey ? 0.1 : 0.001, snap = (value: number) => Math.round(value / step) * step
    this.size = [snap(delta.dot(u)), snap(delta.dot(w))]
    const [a, b] = this.size
    this.preview.loop([[0, 0], [a, 0], [a, b], [0, b]].map(([x, y]) => point.clone().addScaledVector(u, x).addScaledVector(w, y)))
    setStudio({ hint: `${Math.abs(a).toFixed(2)} × ${Math.abs(b).toFixed(2)} м` })
  }
  up() {
    const { start } = this, [a, b] = this.size
    this.start = null
    this.preview.hide()
    setStudio({ hint: this.hint })
    if (!start || Math.abs(a) < 0.02 || Math.abs(b) < 0.02) return
    if (start.id && start.face !== null) this.cut(start.id, start.face, start.point, start.u, start.w)
    else {
      // Новый объём ложится на поверхность: его локальная ось Y смотрит по нормали.
      const center = start.point.clone().addScaledVector(start.u, a / 2).addScaledVector(start.w, b / 2)
      const rotation = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(start.u, start.normal, start.u.clone().cross(start.normal)), 'YXZ')
      const degrees = [rotation.x, rotation.y, rotation.z].map((value) => Math.round(THREE.MathUtils.radToDeg(value) * 1e4) / 1e4) as Point
      addObject({ object: { ...baseObject('', 'Объём', 'mesh'), rotation: degrees, slots: ['concrete'], body: 'static' }, mesh: boxMesh(Math.abs(a), THICKNESS, Math.abs(b)), presets: ['concrete'] }, center.toArray().map((value) => Math.round(value * 1e4) / 1e4) as Point)
    }
    setStudio({ tool: 'push' })
  }
  private cut(id: string, face: number, point: THREE.Vector3, u: THREE.Vector3, w: THREE.Vector3) {
    if (!convertToMesh(id)) return
    const { document } = studio(), mesh = document!.meshes[objectById(document, id)!.mesh!], root = this.context.view.objects.get(id)!.root
    const inverse = root.matrixWorld.clone().invert(), origin = point.clone().applyMatrix4(inverse), linear = new THREE.Matrix3().setFromMatrix4(inverse)
    const lu = u.clone().applyMatrix3(linear), lw = w.clone().applyMatrix3(linear), size: [number, number] = [this.size[0] * lu.length(), this.size[1] * lw.length()]
    const result = drawRectOnFace(mesh, face, origin.toArray(), lu.normalize().toArray(), lw.normalize().toArray(), size, triangulateWithHole)
    if (result.mesh === mesh) return toast('Контур должен лежать внутри грани')
    setMesh(id, result.mesh, 'Контур на грани')
    setStudio({ selection: [id] })
  }
  cancel() { this.start = null; this.preview.hide() }
}
