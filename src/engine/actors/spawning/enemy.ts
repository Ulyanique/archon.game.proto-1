import { ENEMIES } from '../../../game/data'
import { G } from '../../../game/store'
import type { Spec } from '../../sites'
import { Actor } from '../actor'
import { scaleEnemy } from '../difficulty'

import { enemyModel } from './enemy-model'
import { makeActor } from './factory'

export function spawnEnemy(spec: Spec, chunk: string): Actor | null {
  const f = G().flags
  if (f['dead:' + spec.id]) return null
  const base = ENEMIES[spec.type]
  if (!base) return null
  if (spec.guard === 'archive' && f.archive_dead) return null
  const { def, tier, dmgMul } = scaleEnemy(base, spec)
  const model = enemyModel(def)
  const y = spec.y + (spec.pad ? 1.2 : 0.15) + (def.kind === 'drone' ? 2.4 : 0)
  const a = makeActor('enemy', spec.id, def.name, model, def.scale ?? 1, spec.x, y, spec.z, def.hp)
  a.def = def
  a.chunk = chunk
  a.tier = tier
  a.dmgMul = dmgMul
  a.guard = spec.guard
  a.raid = !!spec.raid
  a.alertSpec = !!spec.alert
  a.wander = !!spec.wander
  a.hover = def.hover ?? 0
  if (def.kind === 'drone') a.hover = 2.5
  if (spec.patrol) a.patrol = spec.patrol as [number, number][]
  a.idleT = Math.random() * 3
  return a
}
