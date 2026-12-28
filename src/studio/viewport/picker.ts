import * as THREE from 'three'
import type { SceneView } from '../../engine/scene/view'
import type { Markers } from './markers'

export interface Hit { id: string; point: THREE.Vector3; normal: THREE.Vector3; face: number | null; distance: number }
const GROUND = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)

/** Лучи из курсора: объект, грань, плоскость. Работает по видимой геометрии, без отдельной структуры. */
export class Picker {
  readonly raycaster = new THREE.Raycaster()
  private readonly pointer = new THREE.Vector2()
  constructor(private readonly camera: THREE.PerspectiveCamera, private readonly canvas: HTMLElement, private readonly view: SceneView, private readonly markers: Markers) {}

  aim(event: { clientX: number; clientY: number }) {
    const box = this.canvas.getBoundingClientRect()
    this.pointer.set(((event.clientX - box.left) / box.width) * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1)
    this.camera.updateMatrixWorld()
    this.raycaster.setFromCamera(this.pointer, this.camera)
    return this.raycaster.ray
  }
  marker(): string | null {
    const hit = this.raycaster.intersectObjects(this.markers.pickable, false)[0]
    return hit ? (hit.object.userData.sceneId as string) : null
  }
  surface(options: { only?: string; ignore?: (id: string) => boolean } = {}): Hit | null {
    const roots = options.only ? [this.view.objects.get(options.only)?.root].filter((item): item is THREE.Object3D => !!item) : [this.view.root]
    for (const hit of this.raycaster.intersectObjects(roots, true)) {
      let node: THREE.Object3D | null = hit.object, visible = true
      let id: string | undefined
      while (node && node !== this.view.root) { visible &&= node.visible; id ??= node.userData.sceneId as string | undefined; node = node.parent }
      if (!id || !visible || !(hit.object instanceof THREE.Mesh) || !hit.face || (options.only && id !== options.only) || options.ignore?.(id)) continue
      const poly = this.view.objects.get(id)?.poly
      const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
      if (normal.dot(this.raycaster.ray.direction) > 0) normal.negate()
      return { id, point: hit.point, normal, face: poly && hit.object === this.view.objects.get(id)!.mesh ? poly.triangleFace[hit.faceIndex!] : null, distance: hit.distance }
    }
    return null
  }
  ground(height = 0): THREE.Vector3 | null {
    GROUND.constant = -height
    const point = this.raycaster.ray.intersectPlane(GROUND, new THREE.Vector3())
    return point && point.distanceTo(this.raycaster.ray.origin) < 2000 ? point : null
  }
  /** Точка для размещения: поверхность под курсором, иначе уровень пола. */
  place(ignore?: (id: string) => boolean): { point: THREE.Vector3; normal: THREE.Vector3 } | null {
    const hit = this.surface(ignore ? { ignore } : {})
    if (hit) return hit
    const point = this.ground()
    return point ? { point, normal: new THREE.Vector3(0, 1, 0) } : null
  }
}
