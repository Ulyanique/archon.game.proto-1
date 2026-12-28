/**
 * Входы в объёмные пещеры (ответ владельца: «делай вход провалами и в скалах»).
 *
 * Вход — капсула с линейно меняющимся радиусом от верхней точки на поверхности (или на склоне)
 * до блоба пещеры. Два вида:
 * - провал: вертикальный конус; верхний радиус r0 выбран так, чтобы склон был проходим (≤ ~48°);
 * - вход в скале: горизонтальная трубка от склона холма к блобу, когда над пещерой есть стена породы.
 *
 * Модуль чистый: рельеф и запреты передаются снаружи (`EntranceEnv`), поэтому тесты идут в Node.
 * Вход влияет на два места: поле пещеры (порода огибает вход, см. `cave-field.ts`) и рельеф
 * (треугольники внутри входа вырезаются, см. `filterEntranceTriangles`).
 */
import type { CaveBlob } from './cave-field'

export type EntranceKind = 'sinkhole' | 'portal'

export interface Entrance {
  kind: EntranceKind
  /** Верхний конец капсулы: на поверхности (провал) или на склоне холма (вход в скале). */
  top: readonly [number, number, number]
  r0: number
  /** Нижний конец капсулы — центр блоба пещеры. */
  bottom: readonly [number, number, number]
  r1: number
}

/** Внешние данные для планировщика: высота рельефа и запрет застройки/воды/дорог/штольни. */
export interface EntranceEnv {
  ground(x: number, z: number): number
  blocked(x: number, z: number): boolean
}

/** Ограничения геометрии: проходимый склон провала и минимальная толщина породы. */
export const SINKHOLE_MIN_DEPTH = 6
/** Глубже этого провал вертикальный: склон не проходим, игрок падает в пещеру. Пещеры лежат на 22–70 м. */
export const SINKHOLE_MAX_DEPTH = 14
export const SINKHOLE_MAX_SHAFT_DEPTH = 90
/** Радиус сужения вертикального провала относительно низа. */
export const SINKHOLE_SHAFT_FLARE = 1.2
/** Отношение r0 − r1 к глубине: склон ≈ 48°, проходим для игрока (`setMaxSlopeClimbAngle` = 54°). */
export const SINKHOLE_RUN_PER_DEPTH = 0.9
export const SINKHOLE_MAX_TOP_RADIUS = 16
export const PORTAL_MIN_FACE = 4
export const PORTAL_MAX_FACE = 150
/** Над пещерой должна быть стена породы этой высоты, иначе трубка выходит в низину. */
export const PORTAL_MIN_WALL = 4
/** Отступ входа от края чанка, чтобы вход целиком попадал в один чанк. */
export const ENTRANCE_CHUNK_MARGIN = 2

/** Капсула с линейным радиусом: положительно снаружи входа, отрицательно внутри. Провал срезан по устью. */
export function entranceSdf(e: Entrance, x: number, y: number, z: number): number {
  const ax = e.top[0], ay = e.top[1], az = e.top[2]
  const bx = e.bottom[0], by = e.bottom[1], bz = e.bottom[2]
  const abx = bx - ax, aby = by - ay, abz = bz - az
  const len2 = abx * abx + aby * aby + abz * abz
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * abx + (y - ay) * aby + (z - az) * abz) / len2)) : 0
  const px = ax + abx * t - x, py = ay + aby * t - y, pz = az + abz * t - z
  const r = e.r0 + (e.r1 - e.r0) * t
  const capsule = Math.hypot(px, py, pz) - r
  // Провал срезан плоскостью устья: над поверхностью пустоты нет. Трубка в скале открыта наружу.
  return e.kind === 'sinkhole' ? Math.max(capsule, y - e.top[1]) : capsule
}

/** Минимум по всем входам: отрицательно внутри хотя бы одного входа. */
export function entrancesSdf(entrances: readonly Entrance[], x: number, y: number, z: number): number {
  let d = Infinity
  for (const e of entrances) d = Math.min(d, entranceSdf(e, x, y, z))
  return d
}

/** Нет запрета в центре и на кольце радиуса r: вход не должен задевать сайт, штольню, воду или дорогу. */
function clear(env: EntranceEnv, x: number, z: number, r: number): boolean {
  if (env.blocked(x, z)) return false
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4
    if (env.blocked(x + Math.cos(a) * (r + 2), z + Math.sin(a) * (r + 2))) return false
  }
  return true
}

/** Наклон трубки-входа вверх от блоба: 0.5 (около 27°). Круче — это уже шахта. */
export const TUBE_SLOPE = 0.5

export interface TubeExit {
  x: number
  y: number
  z: number
}

/**
 * Выход трубки из пещеры (x0, y0, z0) радиуса r1 на склон. Луч идёт горизонтально; линия трубки
 * y = y0 + TUBE_SLOPE·t. Выход — первая точка на t ≥ PORTAL_MIN_FACE, где склон опустился до трубки.
 * До выхода трубка всегда под породой (первое пересечение). Чистая функция.
 */
export function findTubeExit(
  ground: (x: number, z: number) => number,
  x0: number,
  y0: number,
  z0: number,
  r1: number,
): TubeExit | null {
  for (let a = 0; a < 16; a++) {
    const dx = Math.cos((a * Math.PI) / 8), dz = Math.sin((a * Math.PI) / 8)
    for (let t = 1; t <= PORTAL_MAX_FACE; t++) {
      const y = y0 + TUBE_SLOPE * t
      const g = ground(x0 + dx * t, z0 + dz * t)
      if (g < y + r1) {
        if (t >= PORTAL_MIN_FACE) return { x: x0 + dx * t, y, z: z0 + dz * t }
        break
      }
    }
  }
  return null
}

/**
 * Вход для блоба пещеры или null. Сначала пробуем провал (он заметнее и проще), затем трубку в скале.
 * Детерминирован: зависит только от блоба и окружения.
 */
export function planEntrance(blob: CaveBlob, env: EntranceEnv): Entrance | null {
  const bottom: [number, number, number] = [blob.x, blob.y, blob.z]
  if (env.blocked(blob.x, blob.z)) return null
  const r1 = Math.max(1.8, blob.r * 0.6)

  const groundHere = env.ground(blob.x, blob.z)
  const depth = groundHere + 0.5 - blob.y
  if (depth >= SINKHOLE_MIN_DEPTH && depth <= SINKHOLE_MAX_SHAFT_DEPTH) {
    // Мелкий провал — воронка с проходимым склоном; глубокий — почти вертикальный колодец.
    const r0 = depth <= SINKHOLE_MAX_DEPTH ? r1 + SINKHOLE_RUN_PER_DEPTH * depth : r1 + SINKHOLE_SHAFT_FLARE
    if (r0 <= SINKHOLE_MAX_TOP_RADIUS && clear(env, blob.x, blob.z, r0))
      return { kind: 'sinkhole', top: [blob.x, groundHere + 0.5, blob.z], r0, bottom, r1 }
  }

  // Вход в скале: трубка от блоба по склону (до TUBE_SLOPE вверх) до точки, где склон пересекает её линию.
  const exit = findTubeExit(env.ground, blob.x, blob.y, blob.z, r1)
  if (exit && clear(env, exit.x, exit.z, r1)) {
    return { kind: 'portal', top: [exit.x, exit.y, exit.z], r0: r1, bottom, r1 }
  }
  return null
}

/** Вход целиком внутри чанка с отступом, чтобы шов поверхности не делил вход между двумя чанками. */
export function entranceInChunk(e: Entrance, cx: number, cz: number, chunkSize: number): boolean {
  const x0 = cx * chunkSize + ENTRANCE_CHUNK_MARGIN, z0 = cz * chunkSize + ENTRANCE_CHUNK_MARGIN
  const x1 = (cx + 1) * chunkSize - ENTRANCE_CHUNK_MARGIN, z1 = (cz + 1) * chunkSize - ENTRANCE_CHUNK_MARGIN
  const reach = e.r0 + 1
  for (const p of [e.top, e.bottom] as const) {
    const x = p[0], z = p[2]
    if (x - reach < x0 || x + reach > x1 || z - reach < z0 || z + reach > z1) return false
  }
  return true
}

/**
 * Вырезает треугольники рельефа, центр которых лежит внутри входа.
 * `positions` и `indices` — в мировых координатах и индексах, как у чанка. Возвращает новый массив индексов.
 */
export function filterEntranceTriangles(positions: Float32Array, indices: Uint32Array, entrances: readonly Entrance[]): Uint32Array {
  if (entrances.length === 0) return indices
  const kept: number[] = []
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3
    const x = (positions[a] + positions[b] + positions[c]) / 3
    const y = (positions[a + 1] + positions[b + 1] + positions[c + 1]) / 3
    const z = (positions[a + 2] + positions[b + 2] + positions[c + 2]) / 3
    // Строго снаружи: треугольник на плоскости устья (значение 0) тоже вырезается.
    if (entrancesSdf(entrances, x, y, z) > 0) kept.push(indices[i], indices[i + 1], indices[i + 2])
  }
  return Uint32Array.from(kept)
}
