import * as THREE from 'three'
import { dot, faceAreaVector, length, normalize, slotOf, type Point, type PolyMesh } from './poly-mesh'
import { triangulateLoop } from './triangulate'

export interface PolyGeometry {
  geometry: THREE.BufferGeometry
  /** Номер исходной грани для каждого треугольника — выделение кликом в редакторе. */
  triangleFace: Uint32Array
  slots: number[]
}

/**
 * GPU-представление сетки. Нормали взвешены по площади граней: фаски дают мягкий блик
 * на кромке без нормал-карты. UV заданы в метрах проекцией по главной оси грани.
 */
export function polyToGeometry(mesh: PolyMesh): PolyGeometry {
  const area = mesh.f.map((_, face) => faceAreaVector(mesh, face))
  const normal = area.map(normalize)
  const smooth = mesh.smooth ?? 0
  const limit = Math.cos((smooth * Math.PI) / 180) - 1e-6
  const touching: number[][] = mesh.v.map(() => [])
  if (smooth > 0) mesh.f.forEach((loop, face) => loop.forEach((index) => touching[index].push(face)))
  const order = mesh.f.map((_, face) => face).sort((a, b) => slotOf(mesh, a) - slotOf(mesh, b) || a - b)
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = [], owner: number[] = []
  const groups: { slot: number; start: number; count: number }[] = []
  for (const face of order) {
    const loop = mesh.f[face]
    if (length(area[face]) < 1e-12) continue
    const base = positions.length / 3
    const n = normal[face]
    const major = Math.abs(n[1]) >= Math.abs(n[0]) && Math.abs(n[1]) >= Math.abs(n[2]) ? 1 : Math.abs(n[0]) >= Math.abs(n[2]) ? 0 : 2
    for (const index of loop) {
      const p = mesh.v[index]
      positions.push(p[0], p[1], p[2])
      let corner: Point = n
      if (smooth > 0) {
        const sum: Point = [0, 0, 0]
        for (const other of touching[index]) if (dot(normal[other], n) >= limit) { sum[0] += area[other][0]; sum[1] += area[other][1]; sum[2] += area[other][2] }
        corner = normalize(sum)
      }
      normals.push(corner[0], corner[1], corner[2])
      if (major === 1) uvs.push(p[0], -p[2])
      else if (major === 0) uvs.push(n[0] > 0 ? -p[2] : p[2], p[1])
      else uvs.push(n[2] > 0 ? p[0] : -p[0], p[1])
    }
    const slot = slotOf(mesh, face)
    let group = groups[groups.length - 1]
    if (!group || group.slot !== slot) groups.push((group = { slot, start: indices.length, count: 0 }))
    for (const triangle of triangulateLoop(loop.map((index) => mesh.v[index]), n)) {
      indices.push(base + triangle[0], base + triangle[1], base + triangle[2])
      owner.push(face)
      group.count += 3
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(positions.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(indices, 1) : new THREE.Uint16BufferAttribute(indices, 1))
  const slots = groups.map((group) => group.slot)
  if (groups.length > 1) groups.forEach((group, index) => geometry.addGroup(group.start, group.count, index))
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return { geometry, triangleFace: Uint32Array.from(owner), slots: slots.length ? slots : [0] }
}

/** Обратный переход: импортированная геометрия становится редактируемой. */
export function geometryToPoly(source: THREE.BufferGeometry, matrix?: THREE.Matrix4, slot = 0): PolyMesh {
  const position = source.getAttribute('position')
  const index = source.index
  const v: Point[] = []
  const point = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i)
    if (matrix) point.applyMatrix4(matrix)
    v.push([point.x, point.y, point.z])
  }
  const f: number[][] = []
  const total = index ? index.count : position.count
  const mirrored = matrix ? matrix.determinant() < 0 : false
  for (let i = 0; i + 2 < total; i += 3) {
    const triangle = [0, 1, 2].map((offset) => (index ? index.getX(i + offset) : i + offset))
    f.push(mirrored ? triangle.reverse() : triangle)
  }
  return { v, f, ...(slot ? { m: f.map(() => slot) } : {}), smooth: 40 }
}
