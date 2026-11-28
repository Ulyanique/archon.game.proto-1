import { np } from '../helpers'
import { type NpcDef } from '../types'
export const crowe: NpcDef = np({
  id: 'crowe',
  name: 'Ф. Кроув',
  role: 'Директор-распорядитель',
  faction: 'settlers',
  color: '#4a5058',
  skin: '#c9a88a',
  bio: 'Пятьдесят лет, тридцать из них — на должности, которой не существует. Верит, что порядок — это форма любви.',
  post: [-16, -18],
  home: [-36, 4],
  social: [-2, 6],
  hp: 80,
})
