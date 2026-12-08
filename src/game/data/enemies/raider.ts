import type { EnemyDef } from './types'
export const raider: EnemyDef = {
  id: 'raider',
  name: 'Крыса коллектора',
  hp: 70,
  dr: 1,
  speed: 3.6,
  kind: 'human',
  faction: 'raiders',
  weapon: { dmg: 12, rpm: 260, range: 35, vel: 300, spread: 4, color: '#ffcf80' },
  xp: 40,
  machine: false,
  color: '#5a4a3c',
  accent: '#8a5a3a',
  loot: [
    ['a_9mm', 6, 18],
    ['f_ration', 0, 1],
    ['c_scrap', 1, 3],
    ['m_bandage', 0, 1],
  ],
}
