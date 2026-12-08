// Совместимый упорядоченный реестр; определения принадлежат профильным модулям.
import { g_frag } from './weapons/g_frag'
import type { WeaponDef } from './weapons/types'
import { w_crowbar } from './weapons/w_crowbar'
import { w_pistol } from './weapons/w_pistol'
import { w_plasma } from './weapons/w_plasma'
import { w_rifle } from './weapons/w_rifle'
import { w_shotgun } from './weapons/w_shotgun'
import { w_smg } from './weapons/w_smg'
import { w_sniper } from './weapons/w_sniper'
export { W } from './weapons/factory'
export { FISTS } from './weapons/fists'
export type { WeaponDef } from './weapons/types'
export const WEAPONS: Record<string, WeaponDef> = {
  w_pistol,
  w_smg,
  w_shotgun,
  w_rifle,
  w_sniper,
  w_plasma,
  w_crowbar,
  g_frag,
}
