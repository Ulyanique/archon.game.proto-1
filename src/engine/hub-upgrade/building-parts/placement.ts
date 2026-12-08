import { rotateXZ } from '../../hub-layout'
import type { BuildingContext } from './context'
export function buildPlacement(ctx: BuildingContext) {
  const { b, shell, original, out, remove, freshStart } = ctx
  // Поворачиваем весь участок постройки вместе с внутренним наполнением и коллизией.
  if (b.angle) {
    const inside = original.filter(
      (s) =>
        !shell.specs.includes(s) &&
        s.k !== 'npc' &&
        s.x > b.x - b.w / 2 &&
        s.x < b.x + b.w / 2 &&
        s.z > b.z - b.d / 2 &&
        s.z < b.z + b.d / 2,
    )
    for (const s of new Set([...shell.specs.filter((s) => !remove.has(s.id)), ...inside, ...out.slice(freshStart)])) {
      ;[s.x, s.z] = rotateXZ(s.x, s.z, b.x, b.z, b.angle)
      s.ry = (s.ry ?? 0) + b.angle
    }
  }
}
