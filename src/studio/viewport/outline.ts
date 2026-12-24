import * as THREE from 'three'
import type { SceneView } from '../../engine/scene/view'
import type { SceneObject } from '../../engine/scene/types'

const RADIUS_SEGMENTS = 48
const circle = (radius: number, plane: 'xz' | 'xy' | 'yz') => { const points: number[] = []; for (let i = 0; i < RADIUS_SEGMENTS; i++) for (const t of [i, i + 1]) { const a = (t / RADIUS_SEGMENTS) * Math.PI * 2, x = Math.cos(a) * radius, y = Math.sin(a) * radius; points.push(...(plane === 'xz' ? [x, 0, y] : plane === 'xy' ? [x, y, 0] : [0, x, y])) } return points }
const cone = (angle: number, range: number) => { const radius = Math.tan((angle * Math.PI) / 360) * range, points: number[] = []; const ring = circle(radius, 'xz'); for (let i = 0; i < ring.length; i += 3) points.push(ring[i], -range, ring[i + 2]); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; points.push(0, 0, 0, Math.cos(a) * radius, -range, Math.sin(a) * radius) } return points }
const person = [...circle(0.35, 'xz'), 0, 0.02, 0, 0, 0.02, -0.75, 0, 0.02, -0.75, -0.14, 0.02, -0.55, 0, 0.02, -0.75, 0.14, 0.02, -0.55, -0.35, 0, 0, -0.35, 1.8, 0, 0.35, 0, 0, 0.35, 1.8, 0, -0.35, 1.8, 0, 0.35, 1.8, 0]

/** Контур выбранных объектов по их настоящим рёбрам; кэш рёбер живёт столько же, сколько геометрия. */
export class Outline {
  readonly root = new THREE.Group()
  private readonly material = new THREE.LineBasicMaterial({ color: '#ffb84d', transparent: true, opacity: 0.85, depthTest: false, toneMapped: false })
  private readonly faint = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4, depthTest: false, toneMapped: false })
  private readonly edges = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>()
  constructor(private readonly view: SceneView) {}

  private lines(points: number[], matrix: THREE.Matrix4, material = this.material) {
    const line = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)), material)
    line.userData.own = true
    line.matrixAutoUpdate = false; line.matrix.copy(matrix); line.frustumCulled = false
    this.root.add(line)
  }
  private clear() { for (const child of [...this.root.children]) { if (child.userData.own) (child as THREE.LineSegments).geometry.dispose(); child.removeFromParent() } }

  show(ids: readonly string[], hovered: string | null) {
    this.clear()
    const draw = (id: string, material: THREE.LineBasicMaterial) => {
      const item = this.view.objects.get(id)
      if (!item) return
      this.shape(item.source, item.root.matrixWorld, material)
      item.root.traverse((node) => {
        if (!(node instanceof THREE.Mesh) || node.userData.sceneId === undefined) return
        let edges = this.edges.get(node.geometry)
        if (!edges) {
          edges = new THREE.EdgesGeometry(node.geometry, 28)
          this.edges.set(node.geometry, edges)
          const own = edges
          node.geometry.addEventListener('dispose', () => own.dispose())
        }
        const line = new THREE.LineSegments(edges, material)
        line.matrixAutoUpdate = false; line.matrix.copy(node.matrixWorld); line.frustumCulled = false
        this.root.add(line)
      })
    }
    for (const id of ids) draw(id, this.material)
    if (hovered && !ids.includes(hovered)) draw(hovered, this.faint)
  }
  private shape(source: SceneObject, world: THREE.Matrix4, material: THREE.LineBasicMaterial) {
    if (source.light) this.lines(source.light.type === 'spot' ? cone(source.light.angle, Math.min(source.light.range, 30)) : [...circle(source.light.range, 'xz'), ...circle(source.light.range, 'xy'), ...circle(source.light.range, 'yz')], world, material)
    if (source.sound) this.lines([...circle(source.sound.radius, 'xz'), ...circle(source.sound.radius, 'xy')], world, material)
    if (source.kind === 'spawn' || source.kind === 'actor') this.lines(person, world, material)
  }
}
