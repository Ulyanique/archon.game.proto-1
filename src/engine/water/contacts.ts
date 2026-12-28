import * as THREE from 'three'

/** Сколько плавающих объектов одновременно оставляют пену. Совпадает с массивом `uContacts[4]` в шейдере. */
export const WATER_CONTACTS = 4

/** Источник пены на воде: корпус у поверхности. `strength` 0–1 задаётся скоростью. */
export interface WaterContact {
  x: number
  z: number
  /** Радиус корпуса, м. Кольцо пены расходится от него. */
  radius: number
  strength: number
  /** Единичный вектор скорости в плоскости XZ; нулевой — направление неизвестно, след круглый. */
  dx?: number
  dz?: number
}

/** Сила следа от скорости: стоящая лодка без пены, на ходу полная за 6 м/с. */
export function contactStrength(speed: number, nearSurface: boolean): number {
  if (!nearSurface || !Number.isFinite(speed)) return 0
  return Math.min(1, Math.max(0, speed / 6))
}

/** Выбирает самые сильные источники, не больше `WATER_CONTACTS`; пустые слоты получают strength 0. */
export function pickContacts(list: readonly WaterContact[]): WaterContact[] {
  return list
    .filter((c) => c.strength > 0 && Number.isFinite(c.x) && Number.isFinite(c.z))
    .sort((a, b) => b.strength - a.strength)
    .slice(0, WATER_CONTACTS)
}

/** Общий массив uniform для всех водных материалов. Заполняется раз в кадр из `pickContacts`. */
export const waterContactUniform = {
  value: Array.from({ length: WATER_CONTACTS }, () => new THREE.Vector4()),
}
/** Направление движения каждого источника (xy = единичный вектор). */
export const waterContactDirUniform = {
  value: Array.from({ length: WATER_CONTACTS }, () => new THREE.Vector2()),
}

export function setWaterContacts(list: readonly WaterContact[]) {
  const picked = pickContacts(list)
  for (let i = 0; i < WATER_CONTACTS; i++) {
    const c = picked[i]
    waterContactUniform.value[i]!.set(c?.x ?? 0, c?.z ?? 0, c?.radius ?? 1, c?.strength ?? 0)
    waterContactDirUniform.value[i]!.set(c?.dx ?? 0, c?.dz ?? 0)
  }
}
