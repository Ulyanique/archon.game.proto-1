import { I } from './factory'
import type { Item } from './types'
export const a_9mm: Item = I('a_9mm', 'Патроны 9 мм', 'ammo', 0.02, 2, 'Стандартный боеприпас.')
export const a_762: Item = I('a_762', 'Патроны 7.62', 'ammo', 0.04, 4, 'Винтовочный боеприпас.')
export const a_12g: Item = I('a_12g', 'Картечь 12 калибра', 'ammo', 0.05, 4, 'Патроны для дробовика.')
export const a_50: Item = I('a_50', 'Патроны .338', 'ammo', 0.06, 9, 'Снайперские патроны.')
export const a_cell: Item = I('a_cell', 'Энергоячейка', 'ammo', 0.2, 25, 'Стандартный накопитель энергии.', {
  tags: ['energy', 'technology'],
})
