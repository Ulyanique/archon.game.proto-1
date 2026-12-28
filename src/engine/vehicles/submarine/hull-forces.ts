/**
 * Силы воды на корпус подлодки по подводным треугольникам. Чистые функции без Rapier и сцены.
 *
 * Корпус — замкнутая сетка с внешней ориентацией граней. Каждый треугольник обрезается плоскостью
 * уровня воды (уровень берётся в центре треугольника: волна внутри одного треугольника почти плоская).
 * Под уровнем остаётся часть треугольника; на неё действует давление p = ρ·g·(уровень − y_центра)
 * в направлении −n. Сумма по замкнутой поверхности даёт силу Архимеда ρ·g·V_под (проверено тестом).
 */
export const RHO = 1000
export const G = 9.81

export type Vec3 = [number, number, number]
export type Quat = [number, number, number, number]

export interface HullMesh {
  /** Вершины в системе корпуса (центр — начало), плоский массив xyz. */
  positions: Float64Array
  /** Треугольники, внешняя ориентация граней (обход против часовой стрелки снаружи). */
  indices: Uint32Array
}

/** Цилиндр вдоль оси Z с торцами; sides — число граней по окружности. */
export function hullCylinder(radius: number, length: number, sides = 24): HullMesh {
  const half = length / 2
  const ring = (z: number) => Array.from({ length: sides }, (_, k) => {
    const a = (k / sides) * Math.PI * 2
    return [radius * Math.cos(a), radius * Math.sin(a), z]
  })
  const front = ring(half), back = ring(-half)
  const positions: number[] = []
  const pushV = (v: number[]) => positions.push(v[0]!, v[1]!, v[2]!)
  front.forEach(pushV)
  back.forEach(pushV)
  const fc = positions.length / 3
  positions.push(0, 0, half)
  const bc = positions.length / 3
  positions.push(0, 0, -half)
  const idx: number[] = []
  for (let k = 0; k < sides; k++) {
    const n = (k + 1) % sides
    // Боковая грань: (передний k, задний k, задний n, передний n) — наружу.
    idx.push(k, sides + k, sides + n, k, sides + n, n)
    // Переднее кольцо: наружу по +Z; заднее: наружу по −Z.
    idx.push(fc, k, n)
    idx.push(bc, sides + n, sides + k)
  }
  return { positions: Float64Array.from(positions), indices: Uint32Array.from(idx) }
}

/** Поворот вектора единичным кватернионом (x, y, z, w). */
export function rotate(q: Quat, v: Vec3): Vec3 {
  const [qx, qy, qz, qw] = q
  const [x, y, z] = v
  // v' = v + 2w(q×v) + 2 q×(q×v)
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x)
  return [
    x + qw * tx + (qy * tz - qz * ty),
    y + qw * ty + (qz * tx - qx * tz),
    z + qw * tz + (qx * ty - qy * tx),
  ]
}

export interface HullLoad {
  /** Сила воды на корпус, Н, в мировых осях. */
  force: Vec3
  /** Момент относительно центра корпуса, Н·м. */
  torque: Vec3
}

/** Обрезка треугольника полуплоскостью y ≤ level. Возвращает многоугольник (0–4 вершин). */
function clipBelow(tri: Vec3[], level: number): Vec3[] {
  const out: Vec3[] = []
  for (let i = 0; i < 3; i++) {
    const a = tri[i]!, b = tri[(i + 1) % 3]!
    const da = level - a[1], db = level - b[1]
    if (da >= 0) out.push(a)
    if (da * db < 0) {
      const t = da / (da - db)
      out.push([a[0] + (b[0] - a[0]) * t, level, a[2] + (b[2] - a[2]) * t])
    }
  }
  return out
}

/**
 * Силы воды на корпус, стоящий в точке `pos` с поворотом `q`. `levelAt(x, z)` — высота поверхности
 * над точкой в мире (штиль + волна). Вода выше корпуса даёт нулевой вклад.
 */
export function hullWaterLoad(mesh: HullMesh, pos: Vec3, q: Quat, levelAt: (x: number, z: number) => number): HullLoad {
  const force: Vec3 = [0, 0, 0], torque: Vec3 = [0, 0, 0]
  const P = mesh.positions, I = mesh.indices
  const world = (i: number): Vec3 => {
    const r = rotate(q, [P[i * 3]!, P[i * 3 + 1]!, P[i * 3 + 2]!])
    return [r[0] + pos[0], r[1] + pos[1], r[2] + pos[2]]
  }
  for (let t = 0; t < I.length; t += 3) {
    const tri = [world(I[t]!), world(I[t + 1]!), world(I[t + 2]!)] as Vec3[]
    const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, cz = (tri[0][2] + tri[1][2] + tri[2][2]) / 3
    const level = levelAt(cx, cz)
    if (tri[0][1] >= level && tri[1][1] >= level && tri[2][1] >= level) continue
    const poly = clipBelow(tri, level)
    if (poly.length < 3) continue
    // Нормаль исходного треугольника (наружу) — у обрезанной части она та же.
    const e1 = [tri[1][0] - tri[0][0], tri[1][1] - tri[0][1], tri[1][2] - tri[0][2]]
    const e2 = [tri[2][0] - tri[0][0], tri[2][1] - tri[0][1], tri[2][2] - tri[0][2]]
    const n = [e1[1]! * e2[2]! - e1[2]! * e2[1]!, e1[2]! * e2[0]! - e1[0]! * e2[2]!, e1[0]! * e2[1]! - e1[1]! * e2[0]!]
    const len = Math.hypot(n[0]!, n[1]!, n[2]!)
    if (len === 0) continue
    const nx = n[0]! / len, ny = n[1]! / len, nz = n[2]! / len
    // Веер треугольников от первой вершины обрезанного многоугольника.
    for (let k = 1; k + 1 < poly.length; k++) {
      const a = poly[0]!, b = poly[k]!, c = poly[k + 1]!
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2]
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]
      const cxn = uy * vz - uz * vy, cyn = uz * vx - ux * vz, czn = ux * vy - uy * vx
      const area = 0.5 * Math.hypot(cxn, cyn, czn)
      if (area === 0) continue
      // Давление линейно по глубине, p(r) = p_c + ∇p·(r − r_c), ∇p = (0, −ρg, 0). Для такого давления
      // сила и момент треугольника считаются точно: ∫p dA = A·p_c, ∫(r − r_c)·p dA = M·∇p, M = A/12·Σ u_k u_kᵀ.
      const gx = (a[0] + b[0] + c[0]) / 3, gy = (a[1] + b[1] + c[1]) / 3, gz = (a[2] + b[2] + c[2]) / 3
      const p = RHO * G * Math.max(0, level - gy)
      // Давление толкает внутрь: сила на корпус = −p·A·n.
      const fx = -p * area * nx, fy = -p * area * ny, fz = -p * area * nz
      force[0] += fx; force[1] += fy; force[2] += fz
      // Момент: τ = −(∫ (r − pos)·p dA) × n.
      const u = [[a[0] - gx, a[1] - gy, a[2] - gz], [b[0] - gx, b[1] - gy, b[2] - gz], [c[0] - gx, c[1] - gy, c[2] - gz]]
      const m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
      for (const w of u) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i]![j]! += (area / 12) * w[i]! * w[j]!
      const grad: Vec3 = [0, -RHO * G, 0]
      const mg = [0, 1, 2].map((i) => m[i]![0]! * grad[0] + m[i]![1]! * grad[1] + m[i]![2]! * grad[2])
      const rx = gx - pos[0], ry = gy - pos[1], rz = gz - pos[2]
      const ix = area * p * rx + mg[0]!, iy = area * p * ry + mg[1]!, iz = area * p * rz + mg[2]!
      // τ = −I × n, I = ∫(r − pos)·p dA.
      torque[0] += -(iy * nz - iz * ny)
      torque[1] += -(iz * nx - ix * nz)
      torque[2] += -(ix * ny - iy * nx)
    }
  }
  return { force, torque }
}
