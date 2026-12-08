import type { EnemyDef } from './types'
export const echo: EnemyDef = {
  id: 'echo',
  name: 'Мутант-«Эхо»',
  hp: 210,
  dr: 4,
  speed: 3.0,
  kind: 'human',
  faction: 'raiders',
  weapon: { dmg: 20, rpm: 48, range: 18, vel: 220, spread: 9, pellets: 3, color: '#c08aff' },
  xp: 190,
  scale: 1.18,
  machine: false,
  color: '#4a3c52',
  accent: '#a06ad0',
  loot: [
    ['c_resin', 1, 3],
    ['m_antidote', 0, 1],
    ['c_chem', 1, 3],
  ],
}
