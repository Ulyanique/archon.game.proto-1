import type { SkillId } from '../rules'

export interface Recipe {
  id: string
  name: string
  needs: Record<string, number>
  gives: [string, number]
  skill?: [SkillId, number]
  req?: string
  perk?: string
  note?: string
}

export const RECIPES: Recipe[] = [
  {
    id: 'r_9mm',
    name: 'Патроны 9 мм ×12',
    needs: { c_scrap: 1, c_powder: 1 },
    gives: ['a_9mm', 12],
    skill: ['engineering', 15],
    req: 'doc_recipe_ammo',
  },
  {
    id: 'r_762',
    name: 'Патроны 7.62 ×8',
    needs: { c_scrap: 2, c_powder: 2 },
    gives: ['a_762', 8],
    skill: ['engineering', 25],
    req: 'doc_recipe_ammo',
  },
  {
    id: 'r_12g',
    name: 'Картечь ×6',
    needs: { c_scrap: 1, c_powder: 2 },
    gives: ['a_12g', 6],
    skill: ['engineering', 20],
    req: 'doc_recipe_ammo',
  },
  {
    id: 'r_cell',
    name: 'Энергоячейка ×2',
    needs: { c_circuit: 2, e_battery: 1 },
    gives: ['a_cell', 2],
    skill: ['electronics', 35],
    perk: 'engineer',
  },
  { id: 'r_stim', name: 'Стимпак', needs: { c_chem: 3, m_bandage: 1 }, gives: ['m_stim', 1], skill: ['medicine', 30] },
  { id: 'r_bandage', name: 'Бинт ×2', needs: { c_chem: 1, c_scrap: 1 }, gives: ['m_bandage', 2] },
  { id: 'r_radaway', name: 'Антирад', needs: { c_chem: 4 }, gives: ['m_radaway', 1], skill: ['science', 30] },
  { id: 'r_frag', name: 'Осколочная граната', needs: { c_scrap: 3, c_powder: 3 }, gives: ['g_frag', 1], skill: ['engineering', 30] },
  { id: 'r_lockpick', name: 'Набор отмычек', needs: { c_scrap: 2 }, gives: ['t_lockpick', 1], skill: ['lockpick', 20] },
  { id: 'r_hack', name: 'Взломщик «Червь»', needs: { c_circuit: 3, e_battery: 1 }, gives: ['t_hackkit', 1], skill: ['electronics', 40] },
  { id: 'r_lantern', name: 'Фонарь-времянка', needs: { c_scrap: 2, c_circuit: 1, e_battery: 1 }, gives: ['t_lantern', 1], note: 'Света на 10 часов, батарею можно заменить' },
]

export const SCRAP_YIELD: Record<string, [string, number][]> = {
  w_pistol: [['c_scrap', 2]],
  w_smg: [
    ['c_scrap', 3],
    ['c_circuit', 1],
  ],
  w_shotgun: [['c_scrap', 3]],
  w_rifle: [['c_scrap', 4]],
  w_plasma: [
    ['c_circuit', 3],
    ['c_scrap', 2],
  ],
  e_battery: [
    ['c_chem', 2],
    ['c_scrap', 1],
  ],
  t_scanner: [['c_circuit', 2]],
  ar_plates: [['c_scrap', 5]],
  t_hackkit: [['c_circuit', 2]],
  d_volt: [['c_chem', 1]],
  e_scope: [['c_circuit', 2]],
  ar_plate_carrier: [['c_scrap', 4]],
}
