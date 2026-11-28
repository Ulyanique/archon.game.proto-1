import { np } from '../helpers'
import { type NpcDef } from '../types'
export const tim: NpcDef = np({
  id: 'tim',
  name: 'Рабочий Тим',
  role: 'Грузчик',
  faction: 'settlers',
  color: '#5a4a3a',
  skin: '#c09a78',
  bio: 'Таскает ящики. Ящики таскают его мнение.',
  post: [-4, 20],
  home: [-36, 12],
  social: [30, 8],
  hp: 70,
})
