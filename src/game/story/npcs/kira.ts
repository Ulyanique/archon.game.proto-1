import { np } from '../helpers'
import { type NpcDef } from '../types'
export const kira: NpcDef = np({
  id: 'kira',
  name: 'Кира Сорокина',
  role: 'Бывший курьер Элеона',
  faction: 'settlers',
  color: '#4a3c5a',
  skin: '#c8a090',
  bio: 'Ищет сестру, которую «взяли на добровольное тестирование» в закрытый комплекс.',
  post: [5, 8],
  home: [-36, 6],
  social: [5, 8],
  hp: 90,
})
