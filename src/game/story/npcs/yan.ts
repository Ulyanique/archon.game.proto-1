import { np } from '../helpers'
import { type NpcDef } from '../types'
export const yan: NpcDef = np({
  id: 'yan',
  name: 'Ян Вебер',
  role: 'Сосед со второго этажа',
  faction: 'settlers',
  color: '#3f525a',
  skin: '#c4a082',
  bio: 'Линейный монтёр из квартиры под вами. Работал в паре с прежним жильцом третьего этажа, пока тот не ушёл вдоль восточных опор.',
  post: [-20.6, 27.8],
  home: [-20.8, 28.2, 3.2],
  social: [-20.5, 34.5],
  hp: 75,
})
