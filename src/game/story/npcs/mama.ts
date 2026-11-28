import { np } from '../helpers'
import { type NpcDef } from '../types'
export const mama: NpcDef = np({
  id: 'mama',
  name: 'Мама Шов',
  role: 'Знахарка и торговка',
  faction: 'settlers',
  color: '#6a3a4a',
  skin: '#a8805a',
  bio: 'Лечит, кормит и ругается — в произвольном порядке.',
  post: [16.5, 20.5],
  home: [-36, 12],
  social: [8, 14],
  hp: 70,
  goods: 'mama',
})
