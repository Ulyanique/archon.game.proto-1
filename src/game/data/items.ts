// Совместимый реестр; порядок предметов намеренно не группируется по категориям.
import * as ammo from './items/ammo'
import * as armor from './items/armor'
import * as artifact from './items/artifact'
import * as clothes from './items/clothes'
import * as component from './items/component'
import * as document from './items/document'
import * as electronics from './items/electronics'
import * as food from './items/food'
import * as key from './items/key'
import * as medicine from './items/medicine'
import * as quest from './items/quest'
import * as tool from './items/tool'
import type { Item } from './items/types'
import * as water from './items/water'
import * as weapon from './items/weapon'
export { CAT_NAMES } from './items/categories'
export { I } from './items/factory'
export type { Item, ItemCat, UseEffect } from './items/types'
export const ITEMS: Record<string, Item> = Object.fromEntries(
  [
    weapon.w_pistol,
    weapon.w_smg,
    weapon.w_shotgun,
    weapon.w_rifle,
    weapon.w_sniper,
    weapon.w_plasma,
    weapon.w_crowbar,
    weapon.g_frag,
    ammo.a_9mm,
    ammo.a_762,
    ammo.a_12g,
    ammo.a_50,
    ammo.a_cell,
    clothes.ar_jumpsuit,
    clothes.ar_coat,
    armor.ar_plates,
    armor.ar_exo,
    medicine.m_stim,
    medicine.m_bandage,
    medicine.m_antibio,
    medicine.m_radaway,
    food.f_ration,
    food.f_noodle,
    water.d_water,
    water.d_volt,
    tool.t_lockpick,
    tool.t_toolkit,
    tool.t_hackkit,
    tool.t_scanner,
    component.c_scrap,
    component.c_circuit,
    component.c_chem,
    component.c_powder,
    electronics.e_battery,
    electronics.e_relay,
    document.doc_harper,
    document.doc_recipe_ammo,
    document.doc_form27,
    document.doc_form27_blank,
    artifact.art_shunt,
    artifact.art_mira,
    key.k_archive,
    key.k_gate,
    quest.q_package,
    quest.q_ledger,
    medicine.m_antidote,
    food.f_jerky,
    component.c_resin,
    electronics.e_scope,
    armor.ar_plate_carrier,
    document.doc_keeper_log,
    tool.t_lantern,
  ].map((i) => [i.id, i]),
)
