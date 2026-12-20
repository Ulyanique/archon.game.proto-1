import { np } from '../helpers'
import { type NpcDef } from '../types'
export const dash: NpcDef = np({
  id: 'dash',
  name: 'Дэш',
  role: 'Караванщик',
  faction: 'settlers',
  color: '#6a5a3a',
  skin: '#a8845e',
  bio: 'Возит соль, слухи и чужие проблемы.',
  post: [28, 14],
  home: [-36, 6],
  social: [30, 6],
  hp: 70,
})
