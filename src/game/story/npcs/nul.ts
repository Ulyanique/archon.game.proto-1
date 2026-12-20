import { np } from '../helpers'
import { type NpcDef } from '../types'
export const nul: NpcDef = np({
  id: 'nul',
  name: 'Брат Нуль',
  role: 'Проповедник Тихого Расчёта',
  faction: 'cult',
  color: '#2c3a2c',
  skin: '#cfc4a8',
  bio: 'Бывший бухгалтер. Нашёл в арифметике бога и теперь не может остановиться.',
  post: [-30, -29.5],
  home: [-30, -32],
  social: [-30, -24],
  hp: 60,
})
