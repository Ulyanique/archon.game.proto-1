import type { EnemyDef } from './types'
export const walker: EnemyDef = {
  id: 'walker',
  name: 'Страж-ходок',
  hp: 190,
  dr: 6,
  speed: 3.1,
  kind: 'robot',
  faction: 'machines',
  weapon: { dmg: 20, rpm: 150, range: 45, vel: 110, spread: 1.6, color: '#ff8a3a' },
  xp: 120,
  scale: 1.2,
  machine: true,
  color: '#3c4044',
  accent: '#ff8a1a',
  loot: [
    ['c_circuit', 2, 5],
    ['e_battery', 0, 1],
    ['c_scrap', 3, 6],
    ['a_cell', 1, 3],
  ],
}
