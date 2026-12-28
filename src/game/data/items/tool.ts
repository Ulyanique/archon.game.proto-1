import { I } from './factory'
import type { Item } from './types'
export const t_lockpick: Item = I('t_lockpick', 'Набор отмычек', 'tool', 0.2, 35, '+15 к Взлому замков, пока в инвентаре.', {
  tags: ['bonus:lockpick:15'],
})
export const t_toolkit: Item = I('t_toolkit', 'Набор инструментов', 'tool', 2.5, 90, '+15 к Ремонту, пока в инвентаре.', {
  tags: ['bonus:repair:15'],
})
export const t_hackkit: Item = I('t_hackkit', 'Взломщик «Червь»', 'tool', 0.8, 140, '+15 к Взлому систем, пока в инвентаре.', {
  tags: ['bonus:hacking:15'],
})
export const t_scanner: Item = I('t_scanner', 'Полевой сканер', 'tool', 0.6, 160, '+10 к Науке и Наблюдательности.', {
  tags: ['bonus:science:10', 'bonus:perception:10'],
})
export const t_lantern: Item = I('t_lantern', 'Фонарь-времянка', 'tool', 0.9, 70, 'Ставится на землю, света на 10 часов. Звери и «Эхо» не заходят в его круг, зато на свету вас видно издалека.')
