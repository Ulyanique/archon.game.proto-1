import { np } from '../helpers'
import { type NpcDef } from '../types'
export const bollard: NpcDef = np({
  id: 'bollard',
  name: 'Сержант Боллард',
  role: 'Начальник караула',
  faction: 'settlers',
  color: '#4a4a34',
  skin: '#c19a7a',
  bio: 'Бывший солдат Хартии. Охраняет ворота, вокруг которых давно есть дыра.',
  post: [3, 52],
  home: [-36, 2],
  social: [30, 6],
  hp: 130,
})
