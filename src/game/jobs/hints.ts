import { CHUNK, SITE_CELL, siteForCell } from '../../engine/terrain'
import { G } from '../store'
import { type JobDef } from './types'

/** Сайты нужного типа — для подсказки «куда идти» */
export function scoutHint(target: string): string {
  const P = G().pose
  let best: { x: number; z: number } | null = null
  let bd = Infinity
  for (let j = -6; j <= 6; j++)
    for (let i = -6; i <= 6; i++) {
      const s = siteForCell(Math.floor(P.x / SITE_CELL) + i, Math.floor(P.z / SITE_CELL) + j)
      if (!s || s.type !== target) continue
      const d = Math.hypot(s.x - P.x, s.z - P.z)
      if (d < bd) {
        bd = d
        best = s
      }
    }
  if (!best) return 'цель не найдена поблизости — уходите дальше от хаба'
  return `ближайший ориентир — ${Math.round(bd)} м (сектор ${Math.floor(best.x / CHUNK)},${Math.floor(best.z / CHUNK)})`
}

/** Сколько бонусных очков даст заказ (для UI) */
export function jobRewardLine(def: JobDef): string {
  return `${def.pay} кр. · ${def.xp} XP · +${def.rep} репутации`
}
