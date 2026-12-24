/**
 * Surface Nets: выделение поверхности из поля расстояний (SDF) на регулярной сетке.
 * Отрицательное значение — внутри материала (порода, стенка пещеры), положительное — воздух.
 *
 * Модуль чистый: без Three.js, DOM и физики. Его можно звать из воркера.
 * Идея алгоритма известна из открытых библиотек (Mikola Lysenko, MIT); код написан заново.
 */

export interface SdfGrid {
  /** Число узлов выборки по осям (не ячеек). Ячеек на одну меньше. */
  nx: number
  ny: number
  nz: number
  /** Размер ячейки в метрах. */
  cell: number
  /** Мировая координата узла (0,0,0). */
  origin: readonly [number, number, number]
  /** Значения в порядке x + nx * (y + ny * z). Длина nx*ny*nz. */
  values: Float32Array
}

export interface SurfaceMesh {
  /** Вершины, по три числа на вершину, мировые координаты. */
  positions: Float32Array
  /** Нормали к поверхности (от материала наружу), по три числа на вершину. */
  normals: Float32Array
  /** Треугольники, по три индекса. Порядок обхода даёт нормаль наружу. */
  indices: Uint32Array
}

// Углы ячейки: бит 0 — x, бит 1 — y, бит 2 — z.
const CORNER_OFFSETS: readonly (readonly [number, number, number])[] = [
  [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0],
  [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
]
// 12 рёбер ячейки как пары углов.
const CELL_EDGES: readonly (readonly [number, number])[] = [
  [0, 1], [2, 3], [4, 5], [6, 7],
  [0, 2], [1, 3], [4, 6], [5, 7],
  [0, 4], [1, 5], [2, 6], [3, 7],
]

function sampleIndex(g: SdfGrid, x: number, y: number, z: number) {
  return x + g.nx * (y + g.ny * z)
}

/** Трилинейная выборка поля в мировых координатах (с зажимом на границе сетки). */
export function sampleSdf(g: SdfGrid, wx: number, wy: number, wz: number): number {
  const fx = Math.min(g.nx - 1, Math.max(0, (wx - g.origin[0]) / g.cell))
  const fy = Math.min(g.ny - 1, Math.max(0, (wy - g.origin[1]) / g.cell))
  const fz = Math.min(g.nz - 1, Math.max(0, (wz - g.origin[2]) / g.cell))
  const x0 = Math.min(g.nx - 2, Math.floor(fx)), y0 = Math.min(g.ny - 2, Math.floor(fy)), z0 = Math.min(g.nz - 2, Math.floor(fz))
  const tx = fx - x0, ty = fy - y0, tz = fz - z0
  const v = (dx: number, dy: number, dz: number) => g.values[sampleIndex(g, x0 + dx, y0 + dy, z0 + dz)]
  const c00 = v(0, 0, 0) * (1 - tx) + v(1, 0, 0) * tx
  const c10 = v(0, 1, 0) * (1 - tx) + v(1, 1, 0) * tx
  const c01 = v(0, 0, 1) * (1 - tx) + v(1, 0, 1) * tx
  const c11 = v(0, 1, 1) * (1 - tx) + v(1, 1, 1) * tx
  return (c00 * (1 - ty) + c10 * ty) * (1 - tz) + (c01 * (1 - ty) + c11 * ty) * tz
}

/** Нормаль как нормированный градиент поля (поле растёт наружу из материала). */
function normalAt(g: SdfGrid, wx: number, wy: number, wz: number, out: Float32Array, at: number) {
  const e = g.cell * 0.5
  const gx = sampleSdf(g, wx + e, wy, wz) - sampleSdf(g, wx - e, wy, wz)
  const gy = sampleSdf(g, wx, wy + e, wz) - sampleSdf(g, wx, wy - e, wz)
  const gz = sampleSdf(g, wx, wy, wz + e) - sampleSdf(g, wx, wy, wz - e)
  const len = Math.hypot(gx, gy, gz) || 1
  out[at] = gx / len
  out[at + 1] = gy / len
  out[at + 2] = gz / len
}

export function surfaceNets(g: SdfGrid): SurfaceMesh {
  const cx = g.nx - 1, cy = g.ny - 1, cz = g.nz - 1
  if (cx < 1 || cy < 1 || cz < 1) return { positions: new Float32Array(0), normals: new Float32Array(0), indices: new Uint32Array(0) }
  const cellCount = cx * cy * cz
  const vertexOfCell = new Int32Array(cellCount).fill(-1)
  const positionsList: number[] = []
  const cornerValues = new Float32Array(8)
  const pos: [number, number, number] = [0, 0, 0]

  // 1. Вершина на каждой ячейке, которую пересекает поверхность.
  for (let k = 0; k < cz; k++)
    for (let j = 0; j < cy; j++)
      for (let i = 0; i < cx; i++) {
        let mask = 0
        for (let c = 0; c < 8; c++) {
          const [dx, dy, dz] = CORNER_OFFSETS[c]
          const val = g.values[sampleIndex(g, i + dx, j + dy, k + dz)]
          cornerValues[c] = val
          if (val < 0) mask |= 1 << c
        }
        if (mask === 0 || mask === 255) continue
        let sx = 0, sy = 0, sz = 0, count = 0
        for (const [a, b] of CELL_EDGES) {
          const va = cornerValues[a], vb = cornerValues[b]
          if ((va < 0) === (vb < 0)) continue
          const t = va / (va - vb)
          const [ax, ay, az] = CORNER_OFFSETS[a], [bx, by, bz] = CORNER_OFFSETS[b]
          sx += ax + (bx - ax) * t
          sy += ay + (by - ay) * t
          sz += az + (bz - az) * t
          count++
        }
        pos[0] = g.origin[0] + (i + sx / count) * g.cell
        pos[1] = g.origin[1] + (j + sy / count) * g.cell
        pos[2] = g.origin[2] + (k + sz / count) * g.cell
        vertexOfCell[i + cx * (j + cy * k)] = positionsList.length / 3
        positionsList.push(pos[0], pos[1], pos[2])
      }

  const vertexCount = positionsList.length / 3
  const positions = Float32Array.from(positionsList)
  const normals = new Float32Array(vertexCount * 3)
  for (let v = 0; v < vertexCount; v++) normalAt(g, positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2], normals, v * 3)

  // 2. Квад на каждом ребре сетки, где знак меняется. Четыре ячейки вокруг ребра.
  const indices: number[] = []
  const cellVertex = (i: number, j: number, k: number) => {
    if (i < 0 || j < 0 || k < 0 || i >= cx || j >= cy || k >= cz) return -1
    return vertexOfCell[i + cx * (j + cy * k)]
  }
  const emitQuad = (a: number, b: number, c: number, d: number, reverse: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return
    if (reverse) indices.push(a, c, b, a, d, c)
    else indices.push(a, b, c, a, c, d)
  }
  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3, v = (axis + 2) % 3
    const dims = [g.nx, g.ny, g.nz]
    const p = [0, 0, 0]
    for (p[2] = 0; p[2] < g.nz; p[2]++)
      for (p[1] = 0; p[1] < g.ny; p[1]++)
        for (p[0] = 0; p[0] < g.nx; p[0]++) {
          if (p[axis] + 1 >= dims[axis]) continue
          const q = [p[0], p[1], p[2]]
          q[axis] += 1
          const inside = g.values[sampleIndex(g, p[0], p[1], p[2])] < 0
          const outside = g.values[sampleIndex(g, q[0], q[1], q[2])] < 0
          if (inside === outside) continue
          // Ячейки вокруг ребра, обход против часовой стрелки вокруг +axis.
          const cell = (du: number, dv: number) => {
            const c = [0, 0, 0]
            c[axis] = p[axis]
            c[u] = p[u] + du
            c[v] = p[v] + dv
            return cellVertex(c[0], c[1], c[2])
          }
          const a = cell(-1, -1), b = cell(0, -1), c = cell(0, 0), d = cell(-1, 0)
          emitQuad(a, b, c, d, !inside)
        }
  }

  return { positions, normals, indices: Uint32Array.from(indices) }
}

/** Объём закрытой поверхности по теореме о дивергенции (положителен при нормалях наружу). */
export function meshVolume(mesh: SurfaceMesh): number {
  const p = mesh.positions, idx = mesh.indices
  let vol = 0
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3
    vol +=
      (p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) -
        p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) +
        p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c])) / 6
  }
  return vol
}
