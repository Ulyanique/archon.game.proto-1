// Совместимый упорядоченный реестр; определения принадлежат профильным модулям.
import { bollard } from './npcs/bollard'
import { crowe } from './npcs/crowe'
import { dash } from './npcs/dash'
import { ivonne } from './npcs/ivonne'
import { kira } from './npcs/kira'
import { mama } from './npcs/mama'
import { marta } from './npcs/marta'
import { max } from './npcs/max'
import { nails } from './npcs/nails'
import { nul } from './npcs/nul'
import { op4 } from './npcs/op4'
import { oskar } from './npcs/oskar'
import { ruth } from './npcs/ruth'
import { talia } from './npcs/talia'
import { tim } from './npcs/tim'
import { yan } from './npcs/yan'
import type { NpcDef } from './types'
export const NPCS: Record<string, NpcDef> = {
  crowe,
  talia,
  oskar,
  mama,
  bollard,
  nul,
  max,
  op4,
  kira,
  nails,
  ivonne,
  tim,
  ruth,
  dash,
  marta,
  yan,
}
