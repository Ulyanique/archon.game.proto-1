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
  /** Мировая координата глобального узла (0,0,0). */
  origin: readonly [number, number, number]
  /** Глобальный индекс выборки локального узла (0,0,0). Для кусков поля; по умолчанию 0. */
  offset?: readonly [number, number, number]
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
  /**
   * Ключ глобальной ячейки для каждой вершины. Нужен для склейки кусков: две разные ячейки
   * могут дать вершины с одинаковыми координатами (на грани ячейки), их нельзя сливать.
   */
  cells?: Float64Array
}

const CELL_KEY_BASE = 65536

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
  const o = g.offset ?? [0, 0, 0]
  const fx = Math.min(g.nx - 1, Math.max(0, (wx - g.origin[0]) / g.cell - o[0]))
  const fy = Math.min(g.ny - 1, Math.max(0, (wy - g.origin[1]) / g.cell - o[1]))
  const fz = Math.min(g.nz - 1, Math.max(0, (wz - g.origin[2]) / g.cell - o[2]))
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

export interface EdgeRegion {
  /** Локальные индексы выборки: рёбра, начинающиеся в [min, max), принадлежат куску. */
  min: readonly [number, number, number]
  max: readonly [number, number, number]
}

/**
 * Поверхность поля. Если задан `owned`, квады строятся только для рёбер из этой области:
 * тогда соседние куски, у которых поля перекрываются на два узла, дают одинаковые
 * вершины на общей границе, и их можно склеить без щелей.
 */
export function surfaceNets(g: SdfGrid, owned?: EdgeRegion): SurfaceMesh {
  const cx = g.nx - 1, cy = g.ny - 1, cz = g.nz - 1
  const empty: SurfaceMesh = { positions: new Float32Array(0), normals: new Float32Array(0), indices: new Uint32Array(0), cells: new Float64Array(0) }
  if (cx < 1 || cy < 1 || cz < 1) return empty
  const off = g.offset ?? [0, 0, 0]
  const cellCount = cx * cy * cz
  const vertexOfCell = new Int32Array(cellCount).fill(-1)
  const positionsList: number[] = []
  const cellKeys: number[] = []
  const cornerValues = new Float32Array(8)

  // 1. Вершина на каждой ячейке, которую пересекает поверхность.
  // Координаты берутся от глобального индекса, поэтому один и тот же узел даёт одинаковые числа в любом куске.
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
        vertexOfCell[i + cx * (j + cy * k)] = positionsList.length / 3
        cellKeys.push(((off[0] + i) * CELL_KEY_BASE + (off[1] + j)) * CELL_KEY_BASE + (off[2] + k))
        positionsList.push(
          g.origin[0] + (off[0] + i + sx / count) * g.cell,
          g.origin[1] + (off[1] + j + sy / count) * g.cell,
          g.origin[2] + (off[2] + k + sz / count) * g.cell,
        )
      }

  // 2. Квад на каждом ребре сетки, где знак меняется. Четыре ячейки вокруг ребра.
  const rawIndices: number[] = []
  const cellVertex = (i: number, j: number, k: number) => {
    if (i < 0 || j < 0 || k < 0 || i >= cx || j >= cy || k >= cz) return -1
    return vertexOfCell[i + cx * (j + cy * k)]
  }
  const emitQuad = (a: number, b: number, c: number, d: number, reverse: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return
    if (reverse) rawIndices.push(a, c, b, a, d, c)
    else rawIndices.push(a, b, c, a, c, d)
  }
  const dims = [g.nx, g.ny, g.nz]
  const lo = owned?.min ?? [0, 0, 0]
  const hi = owned?.max ?? [g.nx - 1, g.ny - 1, g.nz - 1]
  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3, v = (axis + 2) % 3
    const p = [0, 0, 0]
    for (p[2] = Math.max(0, lo[2]); p[2] < Math.min(g.nz, hi[2]); p[2]++)
      for (p[1] = Math.max(0, lo[1]); p[1] < Math.min(g.ny, hi[1]); p[1]++)
        for (p[0] = Math.max(0, lo[0]); p[0] < Math.min(g.nx, hi[0]); p[0]++) {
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

  // 3. Убираем вершины, на которые не ссылается ни один треугольник (в куске их много).
  const remap = new Int32Array(positionsList.length / 3).fill(-1)
  const kept: number[] = []
  const keptCells: number[] = []
  const indices = new Uint32Array(rawIndices.length)
  for (let t = 0; t < rawIndices.length; t++) {
    const old = rawIndices[t]
    if (remap[old] < 0) {
      remap[old] = kept.length / 3
      kept.push(positionsList[old * 3], positionsList[old * 3 + 1], positionsList[old * 3 + 2])
      keptCells.push(cellKeys[old])
    }
    indices[t] = remap[old]
  }
  const positions = Float32Array.from(kept)
  const vertexCount = positions.length / 3
  if (vertexCount === 0) return empty
  const normals = new Float32Array(vertexCount * 3)
  for (let v = 0; v < vertexCount; v++) normalAt(g, positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2], normals, v * 3)
  return { positions, normals, indices, cells: Float64Array.from(keptCells) }
}

/** Начала кусков в ячейках: для каждого куска — левый нижний угол в глобальных индексах ячеек. */
export function planChunks(g: SdfGrid, chunkCells: number): [number, number, number][] {
  const n = [g.nx, g.ny, g.nz]
  const out: [number, number, number][] = []
  for (let cz0 = 0; cz0 < n[2] - 1; cz0 += chunkCells)
    for (let cy0 = 0; cy0 < n[1] - 1; cy0 += chunkCells)
      for (let cx0 = 0; cx0 < n[0] - 1; cx0 += chunkCells) out.push([cx0, cy0, cz0])
  return out
}

/** Строит один кусок из `planChunks`. Его можно вызывать по одному за кадр. */
export function meshChunk(g: SdfGrid, chunkCells: number, c0: readonly [number, number, number]): SurfaceMesh {
  const n = [g.nx, g.ny, g.nz]
  const PAD = 2
  const s0 = c0.map((c) => Math.max(0, c - PAD))
  const s1 = c0.map((c, k) => Math.min(n[k] - 1, c + chunkCells + PAD))
  const sub = [s1[0] - s0[0] + 1, s1[1] - s0[1] + 1, s1[2] - s0[2] + 1]
  const values = new Float32Array(sub[0] * sub[1] * sub[2])
  for (let z = 0; z < sub[2]; z++)
    for (let y = 0; y < sub[1]; y++)
      for (let x = 0; x < sub[0]; x++)
        values[x + sub[0] * (y + sub[1] * z)] = g.values[(s0[0] + x) + n[0] * ((s0[1] + y) + n[1] * (s0[2] + z))]
  const local: SdfGrid = {
    nx: sub[0], ny: sub[1], nz: sub[2], cell: g.cell,
    origin: g.origin, offset: [s0[0] + (g.offset?.[0] ?? 0), s0[1] + (g.offset?.[1] ?? 0), s0[2] + (g.offset?.[2] ?? 0)],
    values,
  }
  // Рёбра этого куска: начальные узлы в [c0, c0+chunk) в глобальных индексах.
  const owned: EdgeRegion = {
    min: c0.map((c, k) => c - s0[k]) as [number, number, number],
    max: c0.map((c, k) => Math.min(c + chunkCells, n[k] - 1) - s0[k]) as [number, number, number],
  }
  return surfaceNets(local, owned)
}

/**
 * Режет большое поле на куски по `chunkCells` ячеек и строит каждый кусок отдельно.
 * Куски перекрываются на два узла с каждой стороны, поэтому на границах нет щелей.
 */
export function surfaceNetsChunked(g: SdfGrid, chunkCells: number): SurfaceMesh {
  return mergeSurfaceMeshes(planChunks(g, chunkCells).map((c0) => meshChunk(g, chunkCells, c0)))
}

/**
 * Склеивает куски. Вершины сливаются по глобальной ячейке, которую они представляют:
 * так общая граница кусков становится одной и той же вершиной, а разные ячейки остаются разными.
 */
export function mergeSurfaceMeshes(parts: readonly SurfaceMesh[]): SurfaceMesh {
  const positions: number[] = []
  const normals: number[] = []
  const indices: number[] = []
  const cells: number[] = []
  const byCell = new Map<number, number>()
  for (const part of parts) {
    if (!part.cells) throw new Error('mergeSurfaceMeshes: у куска нет ключей ячеек')
    const remap = new Uint32Array(part.positions.length / 3)
    for (let v = 0; v < remap.length; v++) {
      const key = part.cells[v]
      let id = byCell.get(key)
      if (id === undefined) {
        id = positions.length / 3
        byCell.set(key, id)
        positions.push(part.positions[v * 3], part.positions[v * 3 + 1], part.positions[v * 3 + 2])
        normals.push(part.normals[v * 3], part.normals[v * 3 + 1], part.normals[v * 3 + 2])
        cells.push(key)
      }
      remap[v] = id
    }
    for (let t = 0; t < part.indices.length; t++) indices.push(remap[part.indices[t]])
  }
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), indices: Uint32Array.from(indices), cells: Float64Array.from(cells) }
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
