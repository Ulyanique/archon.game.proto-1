/**
 * Гидравлическая эрозия рельефа на сетке (капельный метод).
 *
 * Капля стартует в случайной точке, стекает по градиенту высоты, набирает скорость и наносы.
 * Пока наносов меньше транспортной способности, она размывает дно; при избытке или на подъёме
 * откладывает наносы. Метод описан в статьях по гидравлической эрозии (Musgrave и др.); код свой.
 *
 * Модуль чистый: сетка `Float32Array` размера n×n, шаг `cell` не нужен (параметры в клетках).
 * Детерминирован по seed. Не привязан к миру: предрасчёт и согласование с дорогами — в следующем шаге.
 */
import { mulberry } from '../noise'

export interface ErosionOptions {
  /** Число капель. */
  droplets: number
  /** Максимум шагов капли. */
  maxSteps: number
  /** Сохранение направления (0…1): больше — плавнее русло. */
  inertia: number
  /** Коэффициент транспортной способности. */
  capacity: number
  /** Минимальный уклон для расчёта способности (защита от нуля на ровном). */
  minSlope: number
  /** Скорость размыва. */
  erode: number
  /** Скорость отложения. */
  deposit: number
  /** Испарение воды за шаг (доля). */
  evaporate: number
  /** Ускорение от спуска. */
  gravity: number
  seed: number
}

export const DEFAULT_EROSION: ErosionOptions = {
  droplets: 20000,
  maxSteps: 60,
  inertia: 0.05,
  capacity: 4,
  minSlope: 0.01,
  erode: 0.3,
  deposit: 0.3,
  evaporate: 0.01,
  gravity: 4,
  seed: 1,
}

export interface ErosionStats {
  /** Сумма изменений высоты по модулю: мера работы эрозии. */
  totalWork: number
  /** Наибольшее понижение в клетке. */
  maxCut: number
  /** Наибольшее повышение в клетке (отложения). */
  maxFill: number
  /** Капель, завершивших путь (не вышедших за край). */
  completed: number
}

/** Билинейная выборка высоты и градиента в точке (x, y), координаты в клетках. */
function sample(h: Float32Array, n: number, x: number, y: number, out: { h: number; gx: number; gy: number }) {
  const ix = Math.floor(x), iy = Math.floor(y)
  const fx = x - ix, fy = y - iy
  const i = iy * n + ix
  const h00 = h[i], h10 = h[i + 1], h01 = h[i + n], h11 = h[i + n + 1]
  out.gx = (h10 - h00) * (1 - fy) + (h11 - h01) * fy
  out.gy = (h01 - h00) * (1 - fx) + (h11 - h10) * fx
  out.h = h00 * (1 - fx) * (1 - fy) + h10 * fx * (1 - fy) + h01 * (1 - fx) * fy + h11 * fx * fy
}

/** Добавляет delta в четыре клетки вокруг (x, y) с весами билинейной выборки. */
function splat(h: Float32Array, n: number, x: number, y: number, delta: number) {
  const ix = Math.floor(x), iy = Math.floor(y)
  const fx = x - ix, fy = y - iy
  const i = iy * n + ix
  h[i] += delta * (1 - fx) * (1 - fy)
  h[i + 1] += delta * fx * (1 - fy)
  h[i + n] += delta * (1 - fx) * fy
  h[i + n + 1] += delta * fx * fy
}

/**
 * Возвращает эродированную копию сетки и статистику. Исходный массив не меняется.
 * Края сетки: капля, дошедшая до края (отступ 1 клетка), завершается.
 */
export function erodeHeightfield(
  source: Float32Array,
  n: number,
  options: Partial<ErosionOptions> = {},
): { heights: Float32Array; stats: ErosionStats } {
  if (n < 4 || source.length !== n * n) throw new Error(`erodeHeightfield: сетка ${n}×${n} не совпадает с массивом`)
  const o: ErosionOptions = { ...DEFAULT_EROSION, ...options }
  const h = new Float32Array(source)
  const before = new Float32Array(source)
  const rand = mulberry(o.seed)
  const s = { h: 0, gx: 0, gy: 0 }
  let completed = 0

  for (let d = 0; d < o.droplets; d++) {
    let x = 1 + rand() * (n - 3)
    let y = 1 + rand() * (n - 3)
    let dx = 0, dy = 0
    let speed = 1, water = 1, sediment = 0

    let steps = 0
    for (; steps < o.maxSteps; steps++) {
      sample(h, n, x, y, s)
      dx = dx * o.inertia - s.gx * (1 - o.inertia)
      dy = dy * o.inertia - s.gy * (1 - o.inertia)
      const len = Math.hypot(dx, dy)
      if (len < 1e-9) {
        const a = rand() * Math.PI * 2
        dx = Math.cos(a)
        dy = Math.sin(a)
      } else {
        dx /= len
        dy /= len
      }
      const nx = x + dx, ny = y + dy
      if (nx < 1 || ny < 1 || nx > n - 2 || ny > n - 2) break

      const hOld = s.h
      sample(h, n, nx, ny, s)
      const dh = s.h - hOld

      // Транспортная способность растёт с уклоном, скоростью и водой.
      const capacityNow = Math.max(-dh, o.minSlope) * speed * water * o.capacity
      if (sediment > capacityNow || dh > 0) {
        // Отложение: на подъёме весь наносовой груз, на спуске — избыток.
        const amount = dh > 0 ? Math.min(dh, sediment) : (sediment - capacityNow) * o.deposit
        sediment -= amount
        splat(h, n, x, y, amount)
      } else {
        // Размыв: не больше уклона и не больше остатка способности.
        const amount = Math.min((capacityNow - sediment) * o.erode, -dh)
        sediment += amount
        splat(h, n, x, y, -amount)
      }

      speed = Math.sqrt(Math.max(0, speed * speed + dh * o.gravity))
      water *= 1 - o.evaporate
      x = nx
      y = ny
    }
    if (steps < o.maxSteps) completed++
  }

  let totalWork = 0, maxCut = 0, maxFill = 0
  for (let i = 0; i < h.length; i++) {
    const diff = h[i] - before[i]
    totalWork += Math.abs(diff)
    if (diff < 0) maxCut = Math.max(maxCut, -diff)
    else maxFill = Math.max(maxFill, diff)
  }
  return { heights: h, stats: { totalWork, maxCut, maxFill, completed } }
}
