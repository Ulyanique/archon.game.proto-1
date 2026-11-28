import { np } from '../helpers'
import { type NpcDef } from '../types'
export const oskar: NpcDef = np({
  id: 'oskar',
  name: 'Оскар Дубль',
  role: 'Торговец',
  faction: 'settlers',
  color: '#3a4a3a',
  skin: '#d2b08c',
  bio: 'Торгует всем, что не прибито. Прибитым — тоже, но дороже.',
  post: [-14, 15.3],
  home: [-36, 10],
  social: [30, 4],
  hp: 70,
  goods: 'oskar',
  loot: [
    ['w_pistol', 1],
    ['a_9mm', 20],
  ],
})
