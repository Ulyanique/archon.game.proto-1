import type { EnemyDef } from './types'
export const turret: EnemyDef = {
  id: 'turret',
  name: 'Автотурель',
  hp: 100,
  dr: 5,
  speed: 0,
  kind: 'turret',
  faction: 'machines',
  weapon: { dmg: 11, rpm: 420, range: 50, vel: 120, spread: 2, color: '#ff4a2a' },
  xp: 70,
  machine: true,
  color: '#34383a',
  accent: '#ff3a1a',
  loot: [
    ['c_circuit', 1, 3],
    ['a_cell', 0, 2],
  ],
}
