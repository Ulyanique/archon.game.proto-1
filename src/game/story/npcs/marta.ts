import { np } from '../helpers'
import { type NpcDef } from '../types'
export const marta: NpcDef = np({
  id: 'marta',
  name: 'Марта Клин',
  role: 'Старшая по корпусу',
  faction: 'settlers',
  color: '#5c4e44',
  skin: '#cbb098',
  bio: 'Ведёт домовую книгу второго корпуса. Уверена, что крыша над головой важнее убеждений, но расписаться всё равно придётся.',
  post: [-20.6, 29.4],
  home: [-21.6, 24.8, 3.2],
  social: [-20.5, 34.5],
  hp: 65,
})
