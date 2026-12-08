import type { Rnd } from '../types'

export function createLoot(r: Rnd) {
  const pick = <T>(a: T[]) => a[Math.floor(r() * a.length)]
  const loot = (): [string, number][] => {
    const pool: [string, number, number][] = [
      ['a_9mm', 6, 20],
      ['a_762', 4, 10],
      ['a_12g', 3, 8],
      ['f_ration', 1, 2],
      ['d_water', 1, 2],
      ['m_bandage', 1, 3],
      ['m_stim', 1, 1],
      ['c_scrap', 2, 6],
      ['c_circuit', 1, 3],
      ['c_chem', 1, 3],
      ['c_powder', 1, 4],
      ['e_battery', 1, 1],
      ['t_lockpick', 1, 1],
      ['m_antibio', 1, 1],
      ['g_frag', 1, 2],
      ['a_cell', 2, 6],
      ['e_relay', 1, 1],
      ['w_pistol', 1, 1],
      ['w_crowbar', 1, 1],
      ['f_jerky', 1, 3],
      ['c_resin', 1, 2],
      ['m_antidote', 1, 1],
    ]
    const out: [string, number][] = []
    for (let i = 0; i < 2 + Math.floor(r() * 3); i++) {
      const p = pick(pool)
      out.push([p[0], p[1] + Math.floor(r() * (p[2] - p[1] + 1))])
    }
    return out
  }
  return { pick, loot }
}
