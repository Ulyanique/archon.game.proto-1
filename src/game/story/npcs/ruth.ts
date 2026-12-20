import { np } from '../helpers'
import { type NpcDef } from '../types'
export const ruth: NpcDef = np({
  id: 'ruth',
  name: 'Старуха Рут',
  role: 'Старожил',
  faction: 'settlers',
  color: '#4a4a52',
  skin: '#c8b09a',
  bio: 'Помнит мир до Архона. Утверждает, что мир не заметил разницы.',
  post: [-8, 8],
  home: [-36, 14],
  social: [-8, 8],
  hp: 40,
})
