import type { EnemyDef } from './types'
export const hound: EnemyDef = {
  id: 'hound',
  name: 'Лабораторный гончак',
  hp: 85,
  dr: 0,
  speed: 6.4,
  kind: 'beast',
  faction: 'raiders',
  weapon: { dmg: 14, rpm: 100, range: 2.1, vel: 0, spread: 0, color: '#fff', melee: true },
  xp: 55,
  scale: 0.9,
  machine: false,
  color: '#3a4636',
  accent: '#a8ff7a',
  loot: [['c_chem', 1, 3]],
}
