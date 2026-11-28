import { np } from '../helpers'
import { type NpcDef } from '../types'
export const max: NpcDef = np({
  id: 'max',
  name: 'Макс «Почтальон»',
  role: 'Курьер (в запое)',
  faction: 'settlers',
  color: '#6a4a2a',
  skin: '#d0a888',
  bio: 'Потерял посылку. Утверждает, что посылка потеряла его.',
  post: [34.5, 4.5],
  home: [-36, 14],
  social: [34.5, 4.5],
  hp: 50,
})
