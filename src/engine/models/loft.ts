import * as THREE from 'three'

/** Сечение вдоль пути: полуоси по ширине и глубине и поправка радиуса по углу. */
export interface Ring { x: number; y: number; z: number; a: number; b?: number; shape?: (angle: number) => number }
export interface LoftOptions { sides?: number; capStart?: boolean; capEnd?: boolean; /** Ось ширины у первого кольца. */ side?: THREE.Vector3; uv?: [number, number] }

/**
 * Протяжка: гладкая поверхность через кольца. Оси колец переносятся вдоль пути без скручивания,
 * нормали общие на шве, поэтому рукав, ствол и каменная арка не показывают граней.
 */
export function loft(rings: readonly Ring[], { sides = 10, capStart = true, capEnd = true, side, uv = [1, 1] }: LoftOptions = {}) {
  const count = rings.length, row = sides + 1, position: number[] = [], uvs: number[] = [], index: number[] = []
  const at = rings.map(({ x, y, z }) => new THREE.Vector3(x, y, z)), across = (side ?? new THREE.Vector3(1, 0, 0)).clone(), along = new THREE.Vector3(), deep = new THREE.Vector3(), point = new THREE.Vector3()
  let walked = 0
  for (let i = 0; i < count; i++) {
    along.subVectors(at[Math.min(count - 1, i + 1)]!, at[Math.max(0, i - 1)]!).normalize()
    across.addScaledVector(along, -across.dot(along))
    if (across.lengthSq() < 1e-6) across.set(along.y, along.z, along.x).addScaledVector(along, -(along.y * along.x + along.z * along.y + along.x * along.z))
    across.normalize()
    deep.crossVectors(across, along)
    if (i) walked += at[i]!.distanceTo(at[i - 1]!)
    const { a, b = a, shape } = rings[i]!
    for (let k = 0; k <= sides; k++) {
      const angle = ((k % sides) / sides) * Math.PI * 2, grow = shape?.(angle) ?? 1
      point.copy(at[i]!).addScaledVector(across, Math.cos(angle) * a * grow).addScaledVector(deep, Math.sin(angle) * b * grow)
      position.push(point.x, point.y, point.z)
      uvs.push((k / sides) * uv[0], walked * uv[1])
    }
  }
  for (let i = 0; i < count - 1; i++) for (let k = 0; k < sides; k++) {
    const a = i * row + k, b = a + row
    index.push(a, b, a + 1, a + 1, b, b + 1)
  }
  const cap = (ring: number, flip: boolean) => {
    const center = position.length / 3, { x, y, z } = at[ring]!
    position.push(x, y, z); uvs.push(0.5 * uv[0], walked * uv[1])
    for (let k = 0; k < sides; k++) { const a = ring * row + k; index.push(...(flip ? [center, a, a + 1] : [center, a + 1, a])) }
  }
  if (capStart) cap(0, true)
  if (capEnd) cap(count - 1, false)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  const normal = geometry.getAttribute('normal')
  for (let i = 0; i < count; i++) {
    const a = i * row, b = a + sides
    point.set(normal.getX(a) + normal.getX(b), normal.getY(a) + normal.getY(b), normal.getZ(a) + normal.getZ(b)).normalize()
    for (const v of [a, b]) normal.setXYZ(v, point.x, point.y, point.z)
  }
  return geometry
}
