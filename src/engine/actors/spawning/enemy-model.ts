import { drone, hound, humanoid, swarmBeast, turret } from '../../models'

import type { EnemyDef } from '../../../game/data'

export function enemyModel(def: EnemyDef) {
  return def.kind === 'beast'
    ? def.build === 'swarm'
      ? swarmBeast(def.color, def.accent, def.scale ?? 1)
      : hound(def.color, def.accent, def.scale ?? 1)
    : def.kind === 'drone'
      ? drone(def.color, def.accent)
      : def.kind === 'turret'
        ? turret(def.color, def.accent)
        : humanoid({
            color: def.color,
            accent: def.accent,
            skin: '#b89878',
            scale: def.scale ?? 1,
            robot: def.machine,
            heavy: def.build === 'heavy' || def.id === 'walker' || def.id === 'raider_heavy',
          })
}
