import type { GameState } from '../../store'
import { hasPerk } from '../progression'

export function timePatch(s: GameState, dtHours: number, t1: number) {
  const patch: any = { time: t1 }
  const k = s.settings.survival === 0 ? 0 : s.settings.survival === 1 ? 1 : 2
  const surv = hasPerk('survivor') ? 0.7 : 1
  patch.hunger = Math.min(100, s.hunger + dtHours * 1.6 * k * surv)
  patch.thirst = Math.min(100, s.thirst + dtHours * 2.2 * k * surv)
  // экономика медленно возвращается к норме
  const eco = { ...s.economy }
  for (const r of Object.keys(eco)) eco[r] += (r === 'energy' ? (s.flags.power > 0.6 ? -0.02 : 0.0) : -eco[r] * 0.01) * dtHours
  patch.economy = eco
  return patch
}
