/**
 * Подмена базовой высоты (без дорог и площадок) для `heightAt`. По умолчанию не задана: высота та же,
 * что и без модуля. Эрозия подключает свою подмену только явным вызовом.
 *
 * ВАЖНО: дороги, гавань и геометрия читают `naturalHeightAt` напрямую и подмену не видят. Поэтому
 * включать подмену в мире нельзя, пока они не переведены на тот же источник (см. docs/ANALYSIS, эрозия).
 */
export type BaseHeightOverride = (x: number, z: number) => number | null

let override: BaseHeightOverride | null = null

/** Задаёт подмену (или снимает, передав null). */
export function setBaseHeightOverride(fn: BaseHeightOverride | null): void {
  override = fn
}

/** Текущая подмена, если задана. Нужна тестам и отладке. */
export function baseHeightOverride(): BaseHeightOverride | null {
  return override
}
