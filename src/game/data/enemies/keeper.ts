import type { EnemyDef } from './types'
export const keeper: EnemyDef = {
  id: 'keeper',
  name: 'Шагоход-«Хранитель»',
  hp: 320,
  dr: 9,
  speed: 2.2,
  kind: 'robot',
  faction: 'machines',
  weapon: { dmg: 26, rpm: 110, range: 52, vel: 130, spread: 2.4, color: '#ff9a3a' },
  xp: 260,
  scale: 1.35,
  machine: true,
  build: 'heavy',
  color: '#3a3e42',
  accent: '#ffa020',
  loot: [
    ['c_circuit', 3, 6],
    ['e_battery', 1, 2],
    ['doc_keeper_log', 0, 1],
    ['c_scrap', 4, 8],
  ],
}
