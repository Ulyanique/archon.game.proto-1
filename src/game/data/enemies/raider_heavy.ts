import type { EnemyDef } from './types'
export const raider_heavy: EnemyDef = {
  id: 'raider_heavy',
  name: 'Громила-вымогатель',
  hp: 150,
  dr: 4,
  speed: 2.8,
  kind: 'human',
  faction: 'raiders',
  weapon: { dmg: 8, rpm: 90, range: 22, vel: 260, spread: 7, pellets: 7, color: '#ffb060' },
  xp: 80,
  scale: 1.12,
  machine: false,
  color: '#3c3430',
  accent: '#7a3a2a',
  loot: [
    ['a_12g', 4, 10],
    ['m_stim', 0, 1],
    ['c_powder', 1, 3],
  ],
}
