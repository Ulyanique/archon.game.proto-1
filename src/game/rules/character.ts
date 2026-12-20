import { type Special } from './attributes'
import { type SkillId } from './skills'

export interface Character {
  name: string
  gender: 'm' | 'f' | 'x'
  look: number
  archetype: string
  background: string
  special: Special
  invested: Partial<Record<SkillId, number>>
  tagged: SkillId[]
  level: number
  xp: number
  skillPoints: number
  perkPoints: number
  perks: string[]
}

export const BACKGROUNDS: { id: string; name: string; desc: string; bonus: Partial<Record<SkillId, number>>; perkHint: string }[] = [
  {
    id: 'courier',
    name: 'Курьер Элеона',
    desc: 'Годами возил пакеты между поселениями. Знает дороги, людей и цену молчания. Курьеров уважают и караванщики, и культ.',
    bonus: { survival: 10, speech: 10, barter: 5 },
    perkHint: 'Дополнительные реплики у торговцев и караванщиков.',
  },
  {
    id: 'technician',
    name: 'Техник-ремонтник',
    desc: 'Чинил то, что чинить уже бессмысленно. Генераторы понимают тебя лучше, чем люди.',
    bonus: { repair: 15, electronics: 10, engineering: 5 },
    perkHint: 'Технические варианты решения открываются раньше.',
  },
  {
    id: 'deserter',
    name: 'Дезертир Хартии',
    desc: 'Сбежал из армии Восстановления, когда приказ перестал иметь смысл. Хартия об этом помнит.',
    bonus: { smallArms: 15, stealth: 10, melee: 5 },
    perkHint: 'Солдаты узнают в тебе своего — или врага.',
  },
  {
    id: 'sleeper',
    name: 'Выходец из криокапсулы',
    desc: 'Проснулся в капсуле, которая числилась сломанной. Помнит мир до Архона — и это не всегда преимущество.',
    bonus: { science: 15, medicine: 10, hacking: 5 },
    perkHint: 'Машины реагируют на старые коды допуска.',
  },
]

export const ARCHETYPES: { id: string; name: string; desc: string; special: Special; tagged: SkillId[] }[] = [
  {
    id: 'tech',
    name: 'Технарь',
    desc: 'Руки и разум. Решает проблемы устройствами.',
    special: { S: 4, P: 6, E: 5, C: 4, I: 8, A: 5, L: 3 },
    tagged: ['hacking', 'repair', 'science'],
  },
  {
    id: 'diplomat',
    name: 'Дипломат',
    desc: 'Слово громче выстрела.',
    special: { S: 3, P: 5, E: 4, C: 8, I: 6, A: 5, L: 4 },
    tagged: ['speech', 'barter', 'perception'],
  },
  {
    id: 'fighter',
    name: 'Боец',
    desc: 'Крепкое тело и тяжёлый палец.',
    special: { S: 7, P: 5, E: 7, C: 3, I: 3, A: 6, L: 4 },
    tagged: ['smallArms', 'melee', 'survival'],
  },
  {
    id: 'shadow',
    name: 'Тень',
    desc: 'Тихо входит, тихо выходит.',
    special: { S: 3, P: 7, E: 4, C: 4, I: 5, A: 8, L: 4 },
    tagged: ['stealth', 'lockpick', 'smallArms'],
  },
  {
    id: 'custom',
    name: 'Ручная настройка',
    desc: 'Распределите 5 свободных очков самостоятельно.',
    special: { S: 5, P: 5, E: 5, C: 5, I: 5, A: 5, L: 5 },
    tagged: [],
  },
]
