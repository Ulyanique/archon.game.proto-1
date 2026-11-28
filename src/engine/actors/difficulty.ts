import { type EnemyDef } from '../../game/data'
import type { Spec } from '../sites'

/** Ярус опасности по расстоянию от хаба: 150 м → 1.0, 1800 м → 2.2.
    Опыт растёт линейно с ярусом, поэтому дальние сайты оправдывают риск. */
export function dangerTier(x: number, z: number): { tier: number; mul: number } {
  const d = Math.hypot(x, z)
  const t = Math.max(0, Math.min(1, (d - 150) / 1650))
  const tier = 1 + Math.round(t * 4) / 4
  return { tier, mul: 1 + (tier - 1) * 1.6 }
}

export function scaleEnemy(base: EnemyDef, spec: Spec): { def: EnemyDef; tier: number; dmgMul: number } {
  const guard = spec.guard === 'archive'
  const { tier, mul } = guard ? { tier: 1, mul: 1 } : dangerTier(spec.x, spec.z)
  if (tier === 1) return { def: base, tier, dmgMul: 1 }
  const def: EnemyDef = {
    ...base,
    name: `${base.name} (ярус ${tier.toFixed(2).replace(/\.?0+$/, '')})`,
    hp: Math.round(base.hp * (1 + (mul - 1) * 0.85)),
    dr: base.dr + Math.floor((tier - 1) * 2),
    xp: Math.round(base.xp * mul),
  }
  return { def, tier, dmgMul: 1 + (mul - 1) * 0.55 }
}
