import { ENEMIES } from '../../../game/data'
import { G } from '../../../game/store'
import type { Spec } from '../../sites'
import { lookOf } from '../../models/actors/stock'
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
  const scaled = scaleEnemy(base, spec)
  const actorScale = spec.scale ?? scaled.def.scale ?? 1
  const def = { ...scaled.def, scale: actorScale, ...(spec.hp ? { hp: spec.hp } : {}) }
  const model = enemyModel(def, lookOf(spec.id, 4))
  const y = spec.y + (spec.pad ? 1.2 : 0.15) + (def.kind === 'drone' ? 2.4 : 0)
  const a = makeActor('enemy', spec.id, spec.name || def.name, model, actorScale, spec.x, y, spec.z, def.hp)
  a.def = def
  a.tier = scaled.tier
  a.dmgMul = scaled.dmgMul
  a.chunk = chunk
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
