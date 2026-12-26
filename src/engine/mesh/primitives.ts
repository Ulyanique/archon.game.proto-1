import { compact, type Point, type PolyMesh } from './poly-mesh'

/** Базовые формы. Начало координат — центр основания: объект сразу стоит на поверхности. */
export function boxMesh(width = 1, height = 1, depth = 1): PolyMesh {
  const x = width / 2, z = depth / 2
  return {
    v: [[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], [-x, height, -z], [x, height, -z], [x, height, z], [-x, height, z]],
    f: [[0, 1, 2, 3], [7, 6, 5, 4], [3, 2, 6, 7], [1, 0, 4, 5], [2, 1, 5, 6], [0, 3, 7, 4]],
  }
}

export function planeMesh(width = 4, depth = 4, segmentsX = 1, segmentsZ = 1): PolyMesh {
  const nx = Math.max(1, Math.round(segmentsX)), nz = Math.max(1, Math.round(segmentsZ))
  const v: Point[] = []
  const f: number[][] = []
  for (let z = 0; z <= nz; z++) for (let x = 0; x <= nx; x++) v.push([(x / nx - 0.5) * width, 0, (z / nz - 0.5) * depth])
  const at = (x: number, z: number) => z * (nx + 1) + x
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) f.push([at(x, z), at(x, z + 1), at(x + 1, z + 1), at(x + 1, z)])
  return { v, f }
}

const ring = (radius: number, y: number, segments: number, phase = 0): Point[] =>
  Array.from({ length: segments }, (_, i) => {
    const angle = (i / segments) * Math.PI * 2 + phase
    return [Math.cos(angle) * radius, y, Math.sin(angle) * radius]
  })

/** Тело вращения по профилю [радиус, высота] снизу вверх; нулевой радиус замыкает полюс. */
export function latheMesh(profile: readonly (readonly [number, number])[], segments = 24, closed = true): PolyMesh {
  const count = Math.max(3, Math.round(segments))
  const v: Point[] = []
  const f: number[][] = []
  const rings = profile.map(([radius, y]) => {
    if (radius <= 1e-6) { v.push([0, y, 0]); return [v.length - 1] }
    const start = v.length
    v.push(...ring(radius, y, count))
    return Array.from({ length: count }, (_, i) => start + i)
  })
  for (let level = 0; level + 1 < rings.length; level++) {
    const a = rings[level], b = rings[level + 1]
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count
      if (a.length === 1 && b.length === 1) continue
      if (a.length === 1) f.push([a[0], b[i], b[j]])
      else if (b.length === 1) f.push([a[i], b[0], a[j]])
      else f.push([a[i], b[i], b[j], a[j]])
    }
  }
  if (closed) {
    const first = rings[0], last = rings[rings.length - 1]
    if (first.length > 1) f.push([...first])
    if (last.length > 1) f.push([...last].reverse())
  }
  return { v, f, smooth: 40 }
}

export const cylinderMesh = (radius = 0.5, height = 1, segments = 24) => latheMesh([[radius, 0], [radius, height]], segments)
export const coneMesh = (radius = 0.5, top = 0, height = 1, segments = 24) => latheMesh([[radius, 0], [top, height]], segments)
export const tubeMesh = (radius = 0.5, thickness = 0.1, height = 1, segments = 24): PolyMesh => {
  const inner = Math.max(0.001, radius - Math.max(0.001, thickness))
  const count = Math.max(3, Math.round(segments))
  const v = [...ring(radius, 0, count), ...ring(radius, height, count), ...ring(inner, 0, count), ...ring(inner, height, count)]
  const f: number[][] = []
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count
    f.push([i, i + count, j + count, j], [i + 2 * count, j + 2 * count, j + 3 * count, i + 3 * count], [i + count, i + 3 * count, j + 3 * count, j + count], [i, j, j + 2 * count, i + 2 * count])
  }
  return { v, f, smooth: 40 }
}

export function sphereMesh(radius = 0.5, segments = 24, rings = 12): PolyMesh {
  const levels = Math.max(2, Math.round(rings))
  const profile = Array.from({ length: levels + 1 }, (_, i): [number, number] => {
    const angle = (i / levels) * Math.PI
    return [i === 0 || i === levels ? 0 : Math.sin(angle) * radius, radius - Math.cos(angle) * radius]
  })
  return { ...latheMesh(profile, segments, false), smooth: 60 }
}

export function torusMesh(radius = 0.6, tube = 0.16, segments = 28, sides = 12): PolyMesh {
  const n = Math.max(3, Math.round(segments)), k = Math.max(3, Math.round(sides))
  const v: Point[] = []
  const f: number[][] = []
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) {
    const a = (i / n) * Math.PI * 2, b = (j / k) * Math.PI * 2
    const r = radius + Math.cos(b) * tube
    v.push([Math.cos(a) * r, tube + Math.sin(b) * tube, Math.sin(a) * r])
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) {
    const a = i * k + j, b = i * k + ((j + 1) % k), c = ((i + 1) % n) * k + ((j + 1) % k), d = ((i + 1) % n) * k + j
    f.push([a, b, c, d])
  }
  return { v, f, smooth: 60 }
}

/** Выдавливание плоского контура (XZ, против часовой при взгляде сверху) вверх. */
export function prismMesh(outline: readonly (readonly [number, number])[], height = 1): PolyMesh {
  const area = outline.reduce((sum, [x, z], i) => { const [nx, nz] = outline[(i + 1) % outline.length]; return sum + x * nz - nx * z }, 0)
  const loop = area < 0 ? [...outline].reverse() : [...outline]
  const n = loop.length
  const v: Point[] = [...loop.map(([x, z]): Point => [x, 0, z]), ...loop.map(([x, z]): Point => [x, height, z])]
  const f: number[][] = [Array.from({ length: n }, (_, i) => i), Array.from({ length: n }, (_, i) => 2 * n - 1 - i)]
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; f.push([i, i + n, j + n, j]) }
  return compact({ v, f })
}

/** Лестница сплошным профилем: ширина, высота подъёма, глубина марша и число ступеней. */
export function stairsMesh(width = 1.2, height = 2.7, depth = 4, steps = 15): PolyMesh {
  const n = Math.max(1, Math.round(steps))
  const side: [number, number][] = [[0, 0]]
  for (let i = 0; i < n; i++) side.push([(i / n) * depth, ((i + 1) / n) * height], [((i + 1) / n) * depth, ((i + 1) / n) * height])
  side.push([depth, 0])
  const count = side.length
  const v: Point[] = [...side.map(([z, y]): Point => [-width / 2, y, z - depth / 2]), ...side.map(([z, y]): Point => [width / 2, y, z - depth / 2])]
  // Боковины делим на прямоугольники ступеней: невыпуклый контур даёт длинные треугольники.
  const f: number[][] = [Array.from({ length: count }, (_, i) => count - 1 - i), Array.from({ length: count }, (_, i) => i + count)]
  for (let i = 0; i < count; i++) { const j = (i + 1) % count; f.push([i, j, j + count, i + count]) }
  return { v, f }
}

/** Арочный проём в прямоугольном массиве. */
export function archMesh(width = 2.4, height = 3, depth = 0.4, opening = 1.4, spring = 1.6, segments = 12): PolyMesh {
  const half = width / 2, r = Math.min(opening / 2, half - 0.05), n = Math.max(3, Math.round(segments))
  const outline: [number, number][] = [[-half, 0], [-r, 0], [-r, spring]]
  for (let i = 1; i < n; i++) { const a = Math.PI - (i / n) * Math.PI; outline.push([Math.cos(a) * r, spring + Math.sin(a) * r]) }
  outline.push([r, spring], [r, 0], [half, 0], [half, height], [-half, height])
  const prism = prismMesh(outline, depth)
  // Профиль строится в XZ; разворачиваем его в вертикальную плоскость XY.
  return { ...prism, v: prism.v.map(([x, y, z]): Point => [x, z, depth / 2 - y]), smooth: 30 }
}

export function wedgeMesh(width = 1, height = 1, depth = 1): PolyMesh {
  const x = width / 2, z = depth / 2
  return { v: [[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], [-x, height, -z], [x, height, -z]], f: [[0, 1, 2, 3], [3, 2, 5, 4], [1, 0, 4, 5], [2, 1, 5], [0, 3, 4]] }
}
