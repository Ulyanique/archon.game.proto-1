// Совместимый упорядоченный реестр; определения принадлежат профильным модулям.
import { echo } from './enemies/echo'
import { hound } from './enemies/hound'
import { keeper } from './enemies/keeper'
import { raider } from './enemies/raider'
import { raider_heavy } from './enemies/raider_heavy'
import { sentry } from './enemies/sentry'
import { sniper_cult } from './enemies/sniper_cult'
import { swarm } from './enemies/swarm'
import { turret } from './enemies/turret'
import type { EnemyDef } from './enemies/types'
import { walker } from './enemies/walker'
export type { EnemyBuild, EnemyDef, EnemyKind } from './enemies/types'
export const ENEMIES: Record<string, EnemyDef> = {
  raider,
  raider_heavy,
  sentry,
  walker,
  turret,
  sniper_cult,
  swarm,
  keeper,
  echo,
  hound,
}
