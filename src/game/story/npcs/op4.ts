import { np } from '../helpers'
import { type NpcDef } from '../types'
export const op4: NpcDef = np({
  id: 'op4',
  name: 'ОП-4',
  role: 'Администратор-бот',
  faction: 'machines',
  color: '#7a7a6a',
  skin: '#8a8a82',
  robot: true,
  bio: 'Бюрократ, пережитый собственной цивилизацией. Принимает заявки с 09:00 до 09:01.',
  post: [-21, -13.5],
  home: [-21, -13.5],
  hp: 120,
})
