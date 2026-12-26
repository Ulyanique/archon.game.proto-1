/**
 * Плавучесть подлодки как горизонтального цилиндра (корпус). Чистые функции без Rapier и сцены.
 *
 * Сила Архимеда: F = ρ·g·L·A_под(h), где A_под — площадь сечения круга ниже уровня воды.
 * h = (уровень − центр)/R, обрезается в [−1, 1]. Балласт меняет массу: при полном заполнении
 * цилиндр тонет, при продувке всплывает. Равновесная глубина — там, где F = m·g.
 */
export const RHO = 1000
export const G = 9.81

export interface HullCylinder {
  /** Радиус корпуса, м. */
  radius: number
  /** Длина корпуса, м. */
  length: number
  /** Полная масса с балластом, кг. */
  mass: number
}

/** Площадь сечения круга радиуса R ниже уровня, заданного безразмерной высотой h ∈ [−1, 1] относительно центра. */
export function submergedFraction(h: number): number {
  const c = Math.max(-1, Math.min(1, h))
  // Площадь сегмента круга ниже линии y = c·R, нормированная на πR²: (acos(−c) + c·√(1−c²)) / π.
  return (Math.acos(-c) + c * Math.sqrt(1 - c * c)) / Math.PI
}

/** Подъёмная сила (Н), вверх, при центре цилиндра на высоте centerY и уровне воды levelY. */
export function buoyancyForce(hull: HullCylinder, centerY: number, levelY: number): number {
  const h = (levelY - centerY) / hull.radius
  const area = Math.PI * hull.radius * hull.radius * submergedFraction(h)
  return RHO * G * hull.length * area
}

/**
 * Равновесная высота центра корпуса (м) по уровню воды: F(centerY) = m·g.
 * null — масса больше полного вытеснения, цилиндр тонет. Нулевая или отрицательная масса — корпус над водой.
 */
export function equilibriumCenterY(hull: HullCylinder, levelY: number): number | null {
  const weight = hull.mass * G
  const full = RHO * G * hull.length * Math.PI * hull.radius * hull.radius
  if (weight > full) return null
  if (weight <= 0) return levelY + hull.radius
  // F убывает по centerY: от полного вытеснения (центр глубоко) до нуля (центр над водой).
  let lo = levelY - hull.radius, hi = levelY + hull.radius
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2
    if (buoyancyForce(hull, mid, levelY) > weight) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}
