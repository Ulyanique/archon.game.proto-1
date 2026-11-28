import { np } from '../helpers'
import { type NpcDef } from '../types'
export const talia: NpcDef = np({
  id: 'talia',
  name: 'Талия Рейн',
  role: 'Главный инженер',
  faction: 'settlers',
  color: '#6a5a2a',
  skin: '#b58a6a',
  bio: 'Чинит генератор приёмной с рождения. Говорит с ним вслух, и он иногда отвечает.',
  post: [19, -11.5],
  home: [-36, 8],
  social: [6, 4],
  hp: 80,
})
