import { np } from '../helpers'
import { RAID } from '../locations'
import { type NpcDef } from '../types'
export const nails: NpcDef = np({
  id: 'nails',
  name: 'Гвоздь',
  role: 'Главарь Крыс',
  faction: 'raiders',
  color: '#4a2a2a',
  skin: '#b89070',
  bio: 'Должен всем. Держится на обещаниях и подозрительной харизме.',
  post: [RAID.x, RAID.z + 3],
  home: [RAID.x, RAID.z + 3],
  hp: 160,
  loot: [
    ['k_archive', 1],
    ['w_shotgun', 1],
    ['a_12g', 8],
  ],
  scale: 1.05,
})
