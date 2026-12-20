import type { EnemyDef } from './types'
export const sniper_cult: EnemyDef = {
  id: 'sniper_cult',
  name: 'Снайпер-культист',
  hp: 60,
  dr: 2,
  speed: 3.2,
  kind: 'human',
  faction: 'raiders',
  weapon: { dmg: 34, rpm: 40, range: 120, vel: 900, spread: 0.6, color: '#ffe0a8' },
  xp: 110,
  scale: 1,
  machine: false,
  color: '#4a4436',
  accent: '#b03a2a',
  loot: [
    ['a_762', 4, 10],
    ['e_scope', 0, 1],
    ['m_bandage', 0, 1],
  ],
}
