// Взлётная полоса самолёта: ровная площадка в рельефе, выровненная по уровню, с плавным переходом к природе.
// Выбрана по поиску: сухое место без участков, дорог и воды, минимальный объём выемки и насыпи.
import { smooth } from '../noise'

export const RUNWAY = {
  /** Центр полосы, м. Ось полосы — вдоль Z. */
  x: -700,
  z: 550,
  length: 650,
  width: 60,
  /** Уровень полосы над уровнем моря (море на −24 м), м. */
  level: -2.14,
  /** Ширина плавного перехода от края полосы к природному рельефу, м. */
  blend: 20,
} as const

/** Высота с учётом полосы. Вне полосы и её перехода возвращает `natural` без изменений. */
export function runwayHeight(x: number, z: number, natural: number): number {
  const dx = Math.abs(x - RUNWAY.x)
  const dz = Math.abs(z - RUNWAY.z)
  // Расстояние до прямоугольника полосы (0 внутри).
  const ex = Math.max(0, dx - RUNWAY.width / 2)
  const ez = Math.max(0, dz - RUNWAY.length / 2)
  const d = Math.hypot(ex, ez)
  if (d === 0) return RUNWAY.level
  if (d >= RUNWAY.blend) return natural
  return natural + (RUNWAY.level - natural) * (1 - smooth(0, RUNWAY.blend, d))
}
