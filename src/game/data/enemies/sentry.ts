import type { EnemyDef } from './types'
export const sentry: EnemyDef = {
  id: 'sentry',
  name: 'Дозорный дрон',
  hp: 45,
  dr: 2,
  speed: 4.6,
  kind: 'drone',
  faction: 'machines',
  weapon: { dmg: 9, rpm: 300, range: 38, vel: 90, spread: 2.5, color: '#ff5a3a' },
  xp: 50,
  hover: 2.6,
  machine: true,
  color: '#33383c',
  accent: '#ff4a2a',
  loot: [
    ['c_circuit', 1, 3],
    ['c_scrap', 1, 2],
    ['a_cell', 0, 1],
  ],
}
