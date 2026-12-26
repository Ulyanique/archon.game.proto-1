import * as THREE from 'three'
import { add, centroid, edgeKey, faceNormal, parseEdge, scale, type Point, type PolyMesh } from '../../engine/mesh/poly-mesh'
import { triangulateLoop } from '../../engine/mesh/triangulate'
import type { SceneView } from '../../engine/scene/view'
import { setMesh } from '../state/commands'
import { resolveElements } from '../state/mesh-ops'
import { objectById, setStudio, settle, studio } from '../state/store'
import type { Picker } from './picker'

export const softRadius = { value: 0 }

/** Правка сетки: показ элементов, точный выбор под курсором и перемещение манипулятором. */
export class MeshEditor {
  readonly root = new THREE.Group()
  private readonly wire = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#d8d4ca', transparent: true, opacity: 0.38, depthTest: false, toneMapped: false }))
  private readonly chosen = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#ffb84d', depthTest: false, transparent: true, toneMapped: false }))
  private readonly points = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 6, sizeAttenuation: false, vertexColors: true, depthTest: false, transparent: true, toneMapped: false }))
  private readonly fill = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ffb84d', transparent: true, opacity: 0.3, depthTest: false, side: THREE.DoubleSide, toneMapped: false }))
  private base: PolyMesh | null = null
  private drawn: PolyMesh | null = null

  constructor(private readonly view: SceneView, private readonly picker: Picker, private readonly camera: THREE.PerspectiveCamera, private readonly canvas: HTMLElement) {
    this.root.matrixAutoUpdate = false
    for (const item of [this.wire, this.chosen, this.points, this.fill]) { item.frustumCulled = false; this.root.add(item) }
    this.root.visible = false
  }
  private current() {
    const { document, editing } = studio(), object = objectById(document, editing)
    const mesh = object?.mesh ? document!.meshes[object.mesh] : undefined, item = editing ? this.view.objects.get(editing) : undefined
    return object && mesh && item ? { object, mesh, world: item.root.matrixWorld } : null
  }
  private set(target: THREE.LineSegments | THREE.Mesh | THREE.Points, positions: number[], colors?: number[]) {
    target.geometry.dispose()
    target.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    if (colors) target.geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  }

  sync() {
    const current = this.current()
    this.root.visible = !!current
    if (!current) { this.drawn = null; return }
    const { mesh, world } = current, { element, elements } = studio()
    this.root.matrix.copy(world); this.root.updateMatrixWorld(true)
    if (this.drawn !== mesh) {
      this.drawn = mesh
      const seen = new Set<string>(), lines: number[] = []
      for (const loop of mesh.f) loop.forEach((a, index) => { const b = loop[(index + 1) % loop.length], key = edgeKey(a, b); if (!seen.has(key)) { seen.add(key); lines.push(...mesh.v[a], ...mesh.v[b]) } })
      this.set(this.wire, lines)
    }
    const selection = resolveElements(mesh, element, elements)
    this.set(this.chosen, element === 'vertex' ? [] : selection.edges.flatMap((key) => { const [a, b] = parseEdge(key); return [...mesh.v[a], ...mesh.v[b]] }))
    this.set(this.fill, element === 'face' ? selection.faces.flatMap((face) => { const loop = mesh.f[face].map((index) => mesh.v[index]); return triangulateLoop(loop, faceNormal(mesh, face)).flatMap((triangle) => triangle.flatMap((index) => loop[index])) }) : [])
    this.points.visible = element === 'vertex'
    if (element === 'vertex') this.set(this.points, mesh.v.flat(), mesh.v.flatMap((_, index) => (selection.vertices.has(index) ? [1, 0.6, 0.12] : [0.62, 0.6, 0.56])))
  }

  private screen(point: Point, world: THREE.Matrix4, out = new THREE.Vector3()) {
    out.set(...point).applyMatrix4(world).project(this.camera)
    return out.set(((out.x + 1) / 2) * this.canvas.clientWidth, ((1 - out.y) / 2) * this.canvas.clientHeight, out.z)
  }
  /** Элемент под курсором. Вершина и ребро ищутся в пикселях, поэтому попасть легко при любом масштабе. */
  pick(event: { clientX: number; clientY: number }): string | null {
    const current = this.current()
    if (!current) return null
    const { mesh, object, world } = current, { element } = studio()
    this.picker.aim(event)
    const hit = this.picker.surface({ only: object.id })
    if (element === 'face') return hit?.face != null ? String(hit.face) : null
    const box = this.canvas.getBoundingClientRect(), pointer = new THREE.Vector2(event.clientX - box.left, event.clientY - box.top)
    const loops = hit?.face != null ? [mesh.f[hit.face]] : mesh.f
    let best: string | null = null, distance = element === 'vertex' ? 14 : 12
    const a = new THREE.Vector3(), b = new THREE.Vector3()
    if (element === 'vertex') { for (const index of new Set(loops.flat())) { this.screen(mesh.v[index], world, a); const d = Math.hypot(a.x - pointer.x, a.y - pointer.y); if (a.z < 1 && d < distance) { distance = d; best = String(index) } } return best }
    for (const loop of loops) for (let i = 0; i < loop.length; i++) {
      const from = loop[i], to = loop[(i + 1) % loop.length]
      this.screen(mesh.v[from], world, a); this.screen(mesh.v[to], world, b)
      if (a.z > 1 || b.z > 1) continue
      const length = (b.x - a.x) ** 2 + (b.y - a.y) ** 2, t = length ? THREE.MathUtils.clamp(((pointer.x - a.x) * (b.x - a.x) + (pointer.y - a.y) * (b.y - a.y)) / length, 0, 1) : 0
      const d = Math.hypot(a.x + (b.x - a.x) * t - pointer.x, a.y + (b.y - a.y) * t - pointer.y)
      if (d < distance) { distance = d; best = edgeKey(from, to) }
    }
    return best
  }
  click(event: PointerEvent) {
    const id = this.pick(event), { elements } = studio(), many = event.shiftKey || event.ctrlKey || event.metaKey
    if (!id) { if (!many) setStudio({ elements: [] }); return }
    setStudio({ elements: many ? (elements.includes(id) ? elements.filter((item) => item !== id) : [...elements, id]) : [id] })
  }
  /** Рамка: берутся элементы, у которых все вершины внутри. */
  box(x0: number, y0: number, x1: number, y1: number, additive: boolean) {
    const current = this.current()
    if (!current) return
    const { mesh, world } = current, { element, elements } = studio(), at = new THREE.Vector3()
    const inside = mesh.v.map((point) => { this.screen(point, world, at); return at.z < 1 && at.x >= x0 && at.x <= x1 && at.y >= y0 && at.y <= y1 })
    const found = new Set<string>(additive ? elements : [])
    if (element === 'vertex') inside.forEach((value, index) => { if (value) found.add(String(index)) })
    else mesh.f.forEach((loop, face) => { if (element === 'face') { if (loop.every((index) => inside[index])) found.add(String(face)) } else loop.forEach((from, i) => { const to = loop[(i + 1) % loop.length]; if (inside[from] && inside[to]) found.add(edgeKey(from, to)) }) })
    setStudio({ elements: [...found] })
  }
  selectAll() {
    const current = this.current()
    if (!current) return
    const { mesh } = current, { element, elements } = studio()
    const all = element === 'face' ? mesh.f.map((_, index) => String(index)) : element === 'vertex' ? mesh.v.map((_, index) => String(index)) : [...new Set(mesh.f.flatMap((loop) => loop.map((from, i) => edgeKey(from, loop[(i + 1) % loop.length]))))]
    setStudio({ elements: elements.length === all.length ? [] : all })
  }

  /** Место и ориентация манипулятора для выделенных элементов. */
  pivot(): { position: THREE.Vector3; rotation: THREE.Quaternion } | null {
    const current = this.current(), { element, elements, space } = studio()
    if (!current || !elements.length) return null
    const { faces, vertices } = resolveElements(current.mesh, element, elements)
    if (!vertices.size) return null
    const rotation = new THREE.Quaternion()
    if (space === 'local' && element === 'face' && faces.length) {
      const normal = new THREE.Vector3(...faces.reduce<Point>((sum, face) => add(sum, faceNormal(current.mesh, face)), [0, 0, 0])).transformDirection(current.world)
      if (normal.lengthSq() > 0.1) rotation.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal)
    }
    return { position: new THREE.Vector3(...centroid(current.mesh, vertices)).applyMatrix4(current.world), rotation }
  }
  begin() { this.base = this.current()?.mesh ?? null }
  transform(delta: THREE.Matrix4) {
    const current = this.current()
    if (!current || !this.base) return
    const { element, elements } = studio(), { vertices } = resolveElements(this.base, element, elements)
    const local = current.world.clone().invert().multiply(delta).multiply(current.world), at = new THREE.Vector3(), base = this.base
    const place = (point: Point): Point => { at.set(...point).applyMatrix4(local); return [at.x, at.y, at.z] }
    const radius = softRadius.value, center = centroid(base, vertices)
    const reach = radius > 0 ? Math.max(0, ...[...vertices].map((index) => Math.hypot(...base.v[index].map((value, axis) => value - center[axis])))) : 0
    const v = base.v.map((point, index) => {
      if (vertices.has(index)) return place(point)
      if (!radius) return point
      const distance = Math.max(0, Math.hypot(...point.map((value, axis) => value - center[axis])) - reach)
      if (distance >= radius) return point
      const t = 1 - distance / radius, weight = t * t * (3 - 2 * t), next = place(point)
      return add(scale(point, 1 - weight), scale(next, weight))
    })
    setMesh(current.object.id, { ...base, v }, 'Переместить элементы', 'elements')
  }
  end() { this.base = null; settle() }
}
