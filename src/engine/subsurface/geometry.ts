import * as THREE from 'three'
import { clipRockToGround } from './rock-cut'
import { MINE, mineSections, PROFILE, sectionPoint, type Section } from './layout'

export type MineMaterial = 'limestone' | 'ore' | 'steel' | 'duct' | 'cable' | 'lamp' | 'wayfinding'
export interface MineMesh {
  material: MineMaterial
  vertices: Float32Array
  indices: Uint32Array
  colors: Float32Array
  solid: boolean
}
/** Builds only the segments owned by this chunk, at every elevation. No global mutable geometry cache. */
export function mineGeometry(cx: number, cz: number): MineMesh[] {
  const ox = cx * 64,
    oz = cz * 64
  if (ox > MINE.x + 80 || ox + 64 < MINE.x - 15 || oz > MINE.z + 5 || oz + 64 < MINE.z - 205) return []
  const data = new Map<MineMaterial, { v: number[]; c: number[] }>()
  const owns = (x: number, z: number) => Math.floor(x / 64) === cx && Math.floor(z / 64) === cz
  const push = (material: MineMaterial, verts: number[]) => {
    let d = data.get(material)
    if (!d) data.set(material, (d = { v: [], c: [] }))
    d.v.push(...verts)
    for (let j = 0; j < verts.length; j += 3) {
      const x = verts[j],
        y = verts[j + 1],
        z = verts[j + 2]
      const strata = Math.sin(y * 2.1 + Math.sin(z * 0.06) * 1.6 + x * 0.04)
      const shade = material === 'limestone' ? 0.62 + strata * 0.08 + Math.sin(x * 3 + z * 5 + y) * 0.035 : 1
      d.c.push(shade, shade * (strata > 0.8 ? 0.87 : 0.95), shade * 0.83)
    }
  }
  const triangle = (m: MineMaterial, a: number[], b: number[], c: number[]) => {
    const floor = [a, b, c].every((v) => Math.abs(v[1] - MINE.floor - (v[2] - MINE.z) * 0.03) < 1e-7)
    if (m === 'limestone' && !floor && Math.max(a[2], b[2], c[2]) > MINE.z - 60) {
      for (const tri of clipRockToGround([a, b, c])) push(m, tri.flat())
    } else push(m, [...a, ...b, ...c])
  }
  const quad = (m: MineMaterial, a: number[], b: number[], c: number[], d: number[]) => {
    triangle(m, a, b, c)
    triangle(m, a, c, d)
  }
  const detailedProfile = PROFILE.flatMap((a, i) => {
    const b = PROFILE[(i + 1) % PROFILE.length],
      steps = i === 0 ? 1 : 3
    return Array.from({ length: steps }, (_, j) => [a[0] + ((b[0] - a[0]) * j) / steps, a[1] + ((b[1] - a[1]) * j) / steps])
  })
  const ring = (s: Section) =>
    detailedProfile.map(([x, y], i) => {
      const rough = s.distance <= 60 || y === 0 ? 0 : Math.sin(s.distance * 1.9 + i * 2.7) * (s.kind === 'cave' ? 0.22 : 0.06)
      return sectionPoint(s, x * (s.half + rough), y * (s.height + rough))
    })
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 8),
    box = new THREE.BoxGeometry(1, 1, 1)
  const stamp = (m: MineMaterial, geometry: THREE.BufferGeometry, matrix: THREE.Matrix4) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone()
    g.applyMatrix4(matrix)
    push(m, Array.from(g.getAttribute('position').array))
    g.dispose()
  }
  const rod = (m: MineMaterial, a: number[], b: number[], radius: number) => {
    const from = new THREE.Vector3(...a),
      to = new THREE.Vector3(...b),
      dir = to.clone().sub(from)
    stamp(
      m,
      cylinder,
      new THREE.Matrix4().compose(
        from.add(to).multiplyScalar(0.5),
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()),
        new THREE.Vector3(radius, dir.length(), radius),
      ),
    )
  }
  const block = (m: MineMaterial, s: Section, side: number, up: number, size: number[]) => {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.atan2(s.nz, s.nx))
    stamp(m, box, new THREE.Matrix4().compose(new THREE.Vector3(...sectionPoint(s, side, up)), q, new THREE.Vector3(...size)))
  }
  for (let i = 0; i < mineSections.length - 1; i++) {
    const a = mineSections[i],
      b = mineSections[i + 1]
    if (!owns((a.x + b.x) / 2, (a.z + b.z) / 2)) continue
    const ar = ring(a),
      br = ring(b)
    for (let j = 0; j < ar.length; j++) {
      const k = (j + 1) % ar.length
      // Ring is CCW seen along the passage. These normals face the accessible void.
      quad('limestone', ar[j], ar[k], br[k], br[j])
    }
    if (i === mineSections.length - 2) {
      const center = sectionPoint(b, 0, b.height * 0.45)
      for (let j = 0; j < ar.length; j++) triangle('ore', br[j], br[(j + 1) % br.length], center)
    }
    // Suspended auxiliary ventilation and its hangers, bolted cable tray and emergency work lights.
    // All large fitted parts share physical vertices; only tiny cables/light diffusers are visual details.
    if (a.distance >= 40) {
      rod('duct', sectionPoint(a, -a.half * 0.65, a.height * 0.65), sectionPoint(b, -b.half * 0.65, b.height * 0.65), 0.3)
      rod('cable', sectionPoint(a, a.half * 0.98, 2.5), sectionPoint(b, b.half * 0.98, 2.5), 0.025)
    }
    if (i % 6 === 0 && a.distance > 40) {
      const side = -a.half * 0.65,
        up = a.height * 0.65
      rod('steel', sectionPoint(a, side, up + 0.3), sectionPoint(a, side, a.height * 0.9), 0.025)
      // Rock bolt face plates at the shoulders: no freestanding immovable clutter.
      for (const side of [-1, 1]) block('steel', a, side * a.half * 0.98, a.height * 0.5, [0.08, 0.16, 0.16])
    }
    if (i % 10 === 0 && a.distance >= 40) {
      block('steel', a, a.half * 0.94, 2.6, [0.12, 0.22, 0.72])
      block('lamp', a, a.half * 0.915, 2.55, [0.06, 0.08, 0.6])
      // Green arrow always points towards decreasing chainage, i.e. the real surface exit.
      const p = (side: number, up: number, along: number) => {
        const v = sectionPoint(a, side, up)
        v[0] -= a.nz * along
        v[2] += a.nx * along
        return v
      }
      const side = a.half - 0.055
      triangle('wayfinding', p(side, 1.75, 0.5), p(side, 1.95, 0.1), p(side, 1.55, 0.1))
      quad('wayfinding', p(side, 1.69, 0.1), p(side, 1.81, 0.1), p(side, 1.81, -0.45), p(side, 1.69, -0.45))
    }
  }
  cylinder.dispose()
  box.dispose()
  return [...data].map(([material, d]) => ({
    material,
    vertices: new Float32Array(d.v),
    colors: new Float32Array(d.c),
    indices: Uint32Array.from({ length: d.v.length / 3 }, (_, i) => i),
    solid: !['cable', 'lamp', 'wayfinding'].includes(material),
  }))
}
