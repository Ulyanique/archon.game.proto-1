import { np } from '../helpers'
import { type NpcDef } from '../types'
export const ivonne: NpcDef = np({
  id: 'ivonne',
  name: 'Ивонн',
  role: 'Лаборантка',
  faction: 'settlers',
  color: '#5a6a6a',
  skin: '#d4b498',
  bio: 'Изучает, почему вода тут на вкус как будущее.',
  post: [10, 22],
  home: [-36, 8],
  social: [-8, -4],
  hp: 50,
})
