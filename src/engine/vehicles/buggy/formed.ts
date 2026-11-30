import * as THREE from 'three'
import { geo } from '../../assemblies/resources'

export type Point = readonly [number, number, number]
/** Closed, equally sampled section rings. Shared vertices soften the formed edges;
 * the end caps are separate triangles so they don't pull the side normals flat.
 */
export function formedLoft(key: string, sections: Point[][]) {
  return geo(`buggy:formed:${key}`, () => {
    const positions = sections.flat(2),
      indices: number[] = [],
      n = sections[0].length
    for (let j = 0; j < sections.length - 1; j++)
      for (let i = 0; i < n; i++) {
        const a = j * n + i,
          b = j * n + ((i + 1) % n),
          c = (j + 1) * n + i,
          d = (j + 1) * n + ((i + 1) % n)
        indices.push(a, b, c, b, d, c)
      }
    for (const [row, reverse] of [
      [0, true],
      [sections.length - 1, false],
    ] as const) {
      const ring = sections[row],
        base = positions.length / 3
      positions.push(...ring.flat())
      const origin = new THREE.Vector3(...ring[0]),
        normal = new THREE.Vector3()
      for (let i = 1; i < ring.length - 1 && normal.lengthSq() < 1e-12; i++)
        normal.crossVectors(new THREE.Vector3(...ring[i]).sub(origin), new THREE.Vector3(...ring[i + 1]).sub(origin))
      const q = new THREE.Quaternion().setFromUnitVectors(normal.normalize(), new THREE.Vector3(0, 0, 1))
      const contour = ring.map((p) => {
        const v = new THREE.Vector3(...p).sub(origin).applyQuaternion(q)
        return new THREE.Vector2(v.x, v.y)
      })
      for (const triangle of THREE.ShapeUtils.triangulateShape(contour, [])) {
        const [a, b, c] = reverse ? [...triangle].reverse() : triangle
        indices.push(base + a, base + b, base + c)
      }
    }
    let volume = 0
    for (let i = 0; i < indices.length; i += 3) {
      const a = new THREE.Vector3().fromArray(positions, indices[i] * 3),
        b = new THREE.Vector3().fromArray(positions, indices[i + 1] * 3),
        c = new THREE.Vector3().fromArray(positions, indices[i + 2] * 3)
      volume += a.dot(b.cross(c))
    }
    if (volume < 0) for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]]
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2))
    return g
  })
}

/** Woven webbing, not a round bar: width in metres, 3 mm thick, folded along its path. */
export function harnessWebbing(points: Point[], width = 0.045, widthAxis: Point = [1, 0, 0]) {
  const section = points.map((point, i) => {
    const p = new THREE.Vector3(...point),
      a = new THREE.Vector3(...points[Math.max(0, i - 1)]),
      b = new THREE.Vector3(...points[Math.min(points.length - 1, i + 1)])
    const tangent = b.sub(a).normalize(),
      across = new THREE.Vector3(...widthAxis)
    across
      .addScaledVector(tangent, -across.dot(tangent))
      .normalize()
      .multiplyScalar(width / 2)
    const normal = tangent.clone().cross(across).normalize().multiplyScalar(0.0015)
    return [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([x, z]) => p.clone().addScaledVector(across, x).addScaledVector(normal, z).toArray() as [number, number, number])
  })
  return formedLoft(`webbing:${JSON.stringify([points, width, widthAxis])}`, section)
}

export function sweptTube(key: string, points: Point[], radius: number) {
  return geo(
    `buggy:tube:${key}`,
    () =>
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          points.map((p) => new THREE.Vector3(...p)),
          false,
          'centripetal',
        ),
        40,
        radius,
        8,
        false,
      ),
  )
}
