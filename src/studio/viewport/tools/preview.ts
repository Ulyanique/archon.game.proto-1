import * as THREE from 'three'

/** Временная геометрия инструментов: контур и полупрозрачная заливка поверх сцены. */
export class Preview {
  private readonly lines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#ffb84d', depthTest: false, transparent: true, toneMapped: false }))
  private readonly fill = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ffb84d', transparent: true, opacity: 0.24, depthTest: false, side: THREE.DoubleSide, toneMapped: false }))
  constructor(overlay: THREE.Scene, private readonly invalidate: () => void) { this.lines.frustumCulled = this.fill.frustumCulled = false; overlay.add(this.fill, this.lines); this.hide() }
  private put(target: THREE.Mesh | THREE.LineSegments, points: readonly THREE.Vector3[]) { target.geometry.dispose(); target.geometry = new THREE.BufferGeometry().setFromPoints([...points]); target.visible = points.length > 0 }
  loop(points: readonly THREE.Vector3[]) {
    this.put(this.lines, points.flatMap((point, index) => [point, points[(index + 1) % points.length]]))
    this.put(this.fill, points.slice(1, -1).flatMap((point, index) => [points[0], point, points[index + 2]]))
    this.invalidate()
  }
  triangles(points: readonly THREE.Vector3[], outline: readonly THREE.Vector3[]) { this.put(this.fill, points); this.put(this.lines, outline); this.invalidate() }
  box(center: THREE.Vector3, size: THREE.Vector3, rotation: THREE.Quaternion) {
    const corner = (x: number, y: number, z: number) => new THREE.Vector3((x * size.x) / 2, (y * size.y) / 2, (z * size.z) / 2).applyQuaternion(rotation).add(center)
    const signs = [[-1, -1], [1, -1], [1, 1], [-1, 1]], bottom = signs.map(([x, z]) => corner(x, -1, z)), top = signs.map(([x, z]) => corner(x, 1, z))
    const outline: THREE.Vector3[] = [], faces: THREE.Vector3[] = []
    for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; outline.push(bottom[i], bottom[n], top[i], top[n], bottom[i], top[i]); faces.push(bottom[i], bottom[n], top[n], bottom[i], top[n], top[i]) }
    this.triangles(faces, outline)
  }
  hide() { this.lines.visible = this.fill.visible = false; this.invalidate() }
}
