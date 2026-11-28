import { type SpecialKey } from './attributes'
import { BACKGROUNDS, type Character } from './character'

export type SkillId =
  | 'smallArms'
  | 'heavy'
  | 'melee'
  | 'unarmed'
  | 'stealth'
  | 'lockpick'
  | 'hacking'
  | 'science'
  | 'medicine'
  | 'repair'
  | 'engineering'
  | 'speech'
  | 'barter'
  | 'survival'
  | 'perception'
  | 'electronics'

export const SKILLS: { id: SkillId; name: string; base: number; attrs: [SpecialKey, number][]; desc: string }[] = [
  {
    id: 'smallArms',
    name: 'Лёгкое оружие',
    base: 10,
    attrs: [
      ['A', 2],
      ['P', 2],
    ],
    desc: 'Пистолеты, ПП, винтовки, дробовики.',
  },
  {
    id: 'heavy',
    name: 'Тяжёлое оружие',
    base: 5,
    attrs: [
      ['S', 2],
      ['E', 2],
    ],
    desc: 'Гранаты, плазма, экспериментальные устройства.',
  },
  {
    id: 'melee',
    name: 'Ближний бой',
    base: 10,
    attrs: [
      ['S', 2],
      ['A', 2],
    ],
    desc: 'Монтировки, инструменты, самодельное оружие.',
  },
  {
    id: 'unarmed',
    name: 'Рукопашная',
    base: 10,
    attrs: [
      ['S', 2],
      ['A', 2],
    ],
    desc: 'Кулаки и пинки.',
  },
  {
    id: 'stealth',
    name: 'Скрытность',
    base: 5,
    attrs: [
      ['A', 3],
      ['P', 1],
    ],
    desc: 'Сокращает дальность обнаружения, удвоенный урон из тени.',
  },
  {
    id: 'lockpick',
    name: 'Взлом замков',
    base: 5,
    attrs: [
      ['P', 1],
      ['A', 2],
    ],
    desc: 'Механические замки дверей и контейнеров.',
  },
  {
    id: 'hacking',
    name: 'Взлом систем',
    base: 0,
    attrs: [
      ['I', 3],
      ['P', 1],
    ],
    desc: 'Терминалы, охранные системы, машины.',
  },
  { id: 'science', name: 'Наука', base: 0, attrs: [['I', 4]], desc: 'Анализ экспериментальных установок и данных.' },
  {
    id: 'medicine',
    name: 'Медицина',
    base: 0,
    attrs: [
      ['I', 2],
      ['P', 1],
      ['E', 1],
    ],
    desc: 'Лечение, диагностика, эффективность медикаментов.',
  },
  {
    id: 'repair',
    name: 'Ремонт',
    base: 5,
    attrs: [
      ['I', 1],
      ['S', 1],
      ['A', 1],
    ],
    desc: 'Генераторы, оружие, механизмы.',
  },
  {
    id: 'engineering',
    name: 'Инженерия',
    base: 0,
    attrs: [
      ['I', 2],
      ['S', 1],
      ['P', 1],
    ],
    desc: 'Крафт, модификации, демонтаж.',
  },
  { id: 'speech', name: 'Речь', base: 5, attrs: [['C', 4]], desc: 'Убеждение, обман, запугивание.' },
  {
    id: 'barter',
    name: 'Торговля',
    base: 5,
    attrs: [
      ['C', 3],
      ['L', 1],
    ],
    desc: 'Скидки и надбавки при обмене.',
  },
  {
    id: 'survival',
    name: 'Выживание',
    base: 5,
    attrs: [
      ['E', 2],
      ['P', 1],
      ['I', 1],
    ],
    desc: 'Голод, жажда, радиация, ориентирование.',
  },
  { id: 'perception', name: 'Наблюдательность', base: 5, attrs: [['P', 4]], desc: 'Секреты, ловушки, детали окружения.' },
  {
    id: 'electronics',
    name: 'Электроника',
    base: 0,
    attrs: [
      ['I', 3],
      ['A', 1],
    ],
    desc: 'Схемы, питание, ретрансляторы.',
  },
]

export function skillBase(ch: Character, id: SkillId): number {
  const s = SKILLS.find((k) => k.id === id)!
  let v = s.base
  for (const [k, m] of s.attrs) v += ch.special[k] * m
  return v
}

export const SKILL_CAP = 100

export function skillValue(ch: Character, id: SkillId, extra = 0): number {
  const bg = BACKGROUNDS.find((b) => b.id === ch.background)?.bonus[id] ?? 0
  let v = skillBase(ch, id) + (ch.invested[id] ?? 0) + bg + extra
  if (ch.tagged.includes(id)) v += 15
  if (ch.perks.includes('techgenius') && (id === 'hacking' || id === 'electronics')) v += 10
  if (ch.perks.includes('engineer') && id === 'engineering') v += 10
  return Math.min(SKILL_CAP, v)
}
