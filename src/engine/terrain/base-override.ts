/**
 * Подмена базовой высоты (без дорог и площадок) для `heightAt`. По умолчанию не задана: высота та же,
 * что и без модуля. Эрозия подключает свою подмену только явным вызовом.
 *
 * ВАЖНО: дороги, гавань и геометрия читают `naturalHeightAt` напрямую и подмену не видят. Поэтому
 * включать подмену в мире нельзя, пока они не переведены на тот же источник (см. docs/ANALYSIS, эрозия).
 */
export type BaseHeightOverride = (x: number, z: number) => number | null

import { naturalHeightAt } from './natural'

let override: BaseHeightOverride | null = null

/** Задаёт подмену (или снимает, передав null). */
export function setBaseHeightOverride(fn: BaseHeightOverride | null): void {
  override = fn
}

/** Текущая подмена, если задана. Нужна тестам и отладке. */
export function baseHeightOverride(): BaseHeightOverride | null {
  return override
}

/**
 * Базовая высота для всех потребителей: дороги, гавань, `heightAt`. Подмена, если задана и вернула число;
 * иначе natural. Так эрозия видна всем сразу, а без подмены поведение прежнее.
 */
export function baseHeightAt(x: number, z: number): number {
  if (override) {
    const v = override(x, z)
    if (v !== null) return v
  }
  return naturalHeightAt(x, z)
}
