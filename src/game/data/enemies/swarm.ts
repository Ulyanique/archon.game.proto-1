import type { EnemyDef } from './types'
export const swarm: EnemyDef = {
  id: 'swarm',
  name: 'Роевик',
  hp: 55,
  dr: 1,
  speed: 5.4,
  kind: 'beast',
  faction: 'machines',
  weapon: { dmg: 9, rpm: 160, range: 2.2, vel: 0, spread: 0, color: '#fff', melee: true },
  xp: 60,
  scale: 0.8,
  machine: false,
  build: 'swarm',
  color: '#3a4a3c',
  accent: '#8aff4a',
  loot: [
    ['c_chem', 1, 3],
    ['c_resin', 0, 2],
  ],
}
