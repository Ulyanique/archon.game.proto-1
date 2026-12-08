import { mine_board, mine_record } from './terminals/mine'
import { home_order, residential_log } from './terminals/residential'
// Совместимый упорядоченный реестр; определения принадлежат профильным модулям.
import { admin } from './terminals/admin'
import { archive_door } from './terminals/archive_door'
import { archive_main } from './terminals/archive_main'
import { church } from './terminals/church'
import { gen } from './terminals/gen'
import { raider } from './terminals/raider'
import { relay } from './terminals/relay'
import type { TermDef } from './types'
export const TERMINALS: Record<string, TermDef> = {
  admin,
  church,
  raider,
  gen,
  archive_door,
  archive_main,
  relay,
  mine_board,
  mine_record,
  residential_log,
  home_order,
}
