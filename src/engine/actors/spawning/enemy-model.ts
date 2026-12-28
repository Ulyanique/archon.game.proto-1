import { drone, hound, humanoid, swarmBeast, turret } from '../../models'

import { mixHex } from '../../models/sculpt'
import type { EnemyDef } from '../../../game/data'

const SKINS = ['#b89878', '#9a7355', '#c9a688', '#7d5a42']
/** Оружие по повадке врага: картечь, дальний выстрел, очередь. Машины и эхо бьют плазмой. */
function enemyWeapon({ machine, id, weapon }: EnemyDef) {
  if (machine || id === 'echo') return 'w_plasma'
  if ((weapon.pellets ?? 1) > 1) return 'w_shotgun'
  return weapon.range >= 100 ? 'w_sniper' : 'w_smg'
}

export function enemyModel(def: EnemyDef, look = 0) {
  return def.kind === 'beast'
    ? def.build === 'swarm'
      ? swarmBeast(def.color, def.accent, def.scale ?? 1)
      : hound(def.color, def.accent, def.scale ?? 1)
    : def.kind === 'drone'
      ? drone(def.color, def.accent)
      : def.kind === 'turret'
        ? turret(def.color, def.accent)
        : humanoid({
            // Краска и ткань в пустоши выгорают: чистый цвет остаётся только у оптики роботов.
            color: def.machine ? def.color : mixHex(def.color, '#5d5548', 0.4),
            accent: def.machine ? def.accent : mixHex(def.accent, '#6a5c48', 0.4),
            skin: SKINS[look % SKINS.length]!,
            scale: def.scale ?? 1,
            robot: def.machine,
            fighter: true,
            weapon: enemyWeapon(def),
            who: `${def.id}:${look}`,
            heavy: def.build === 'heavy' || def.id === 'walker' || def.id === 'raider_heavy',
          })
}
