// ARCHON — чистые игровые правила (без побочных эффектов, пригодны для unit-тестов)

export type SpecialKey = 'S' | 'P' | 'E' | 'C' | 'I' | 'A' | 'L'
export type Special = Record<SpecialKey, number>

export const SPECIAL_INFO: { key: SpecialKey; name: string; short: string; desc: string }[] = [
  { key: 'S', name: 'Сила', short: 'STR', desc: 'Переносимый вес, ближний бой, перемещение тяжёлых объектов (удержание физических тел).' },
  { key: 'P', name: 'Восприятие', short: 'PER', desc: 'Обнаружение, точность, дальность радара угроз, поиск скрытых панелей.' },
  { key: 'E', name: 'Выносливость', short: 'END', desc: 'Здоровье, запас выносливости, сопротивление радиации и болезням.' },
  { key: 'C', name: 'Харизма', short: 'CHA', desc: 'Переговоры, торговля, отношение NPC, лояльность компаньонов.' },
  { key: 'I', name: 'Интеллект', short: 'INT', desc: 'Очки навыков, наука, взлом, понимание найденных технологий.' },
  { key: 'A', name: 'Ловкость', short: 'AGI', desc: 'Скорость, скрытность, очки действий (AP), скорость перезарядки.' },
  { key: 'L', name: 'Удача', short: 'LCK', desc: 'Критические попадания, исход проверок, находки в контейнерах.' },
]

export type SkillId =
  | 'smallArms' | 'heavy' | 'melee' | 'unarmed' | 'stealth' | 'lockpick' | 'hacking' | 'science'
  | 'medicine' | 'repair' | 'engineering' | 'speech' | 'barter' | 'survival' | 'perception' | 'electronics'

export const SKILLS: { id: SkillId; name: string; base: number; attrs: [SpecialKey, number][]; desc: string }[] = [
  { id: 'smallArms', name: 'Лёгкое оружие', base: 10, attrs: [['A', 2], ['P', 2]], desc: 'Пистолеты, ПП, винтовки, дробовики.' },
  { id: 'heavy', name: 'Тяжёлое оружие', base: 5, attrs: [['S', 2], ['E', 2]], desc: 'Гранаты, плазма, экспериментальные устройства.' },
  { id: 'melee', name: 'Ближний бой', base: 10, attrs: [['S', 2], ['A', 2]], desc: 'Монтировки, инструменты, самодельное оружие.' },
  { id: 'unarmed', name: 'Рукопашная', base: 10, attrs: [['S', 2], ['A', 2]], desc: 'Кулаки и пинки.' },
  { id: 'stealth', name: 'Скрытность', base: 5, attrs: [['A', 3], ['P', 1]], desc: 'Сокращает дальность обнаружения, удвоенный урон из тени.' },
  { id: 'lockpick', name: 'Взлом замков', base: 5, attrs: [['P', 1], ['A', 2]], desc: 'Механические замки дверей и контейнеров.' },
  { id: 'hacking', name: 'Взлом систем', base: 0, attrs: [['I', 3], ['P', 1]], desc: 'Терминалы, охранные системы, машины.' },
  { id: 'science', name: 'Наука', base: 0, attrs: [['I', 4]], desc: 'Анализ экспериментальных установок и данных.' },
  { id: 'medicine', name: 'Медицина', base: 0, attrs: [['I', 2], ['P', 1], ['E', 1]], desc: 'Лечение, диагностика, эффективность медикаментов.' },
  { id: 'repair', name: 'Ремонт', base: 5, attrs: [['I', 1], ['S', 1], ['A', 1]], desc: 'Генераторы, оружие, механизмы.' },
  { id: 'engineering', name: 'Инженерия', base: 0, attrs: [['I', 2], ['S', 1], ['P', 1]], desc: 'Крафт, модификации, демонтаж.' },
  { id: 'speech', name: 'Речь', base: 5, attrs: [['C', 4]], desc: 'Убеждение, обман, запугивание.' },
  { id: 'barter', name: 'Торговля', base: 5, attrs: [['C', 3], ['L', 1]], desc: 'Скидки и надбавки при обмене.' },
  { id: 'survival', name: 'Выживание', base: 5, attrs: [['E', 2], ['P', 1], ['I', 1]], desc: 'Голод, жажда, радиация, ориентирование.' },
  { id: 'perception', name: 'Наблюдательность', base: 5, attrs: [['P', 4]], desc: 'Секреты, ловушки, детали окружения.' },
  { id: 'electronics', name: 'Электроника', base: 0, attrs: [['I', 3], ['A', 1]], desc: 'Схемы, питание, ретрансляторы.' },
]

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
  { id: 'courier', name: 'Курьер Элеона', desc: 'Годами возил пакеты между поселениями. Знает дороги, людей и цену молчания. Курьеров уважают и караванщики, и культ.', bonus: { survival: 10, speech: 10, barter: 5 }, perkHint: 'Дополнительные реплики у торговцев и караванщиков.' },
  { id: 'technician', name: 'Техник-ремонтник', desc: 'Чинил то, что чинить уже бессмысленно. Генераторы понимают тебя лучше, чем люди.', bonus: { repair: 15, electronics: 10, engineering: 5 }, perkHint: 'Технические варианты решения открываются раньше.' },
  { id: 'deserter', name: 'Дезертир Хартии', desc: 'Сбежал из армии Восстановления, когда приказ перестал иметь смысл. Хартия об этом помнит.', bonus: { smallArms: 15, stealth: 10, melee: 5 }, perkHint: 'Солдаты узнают в тебе своего — или врага.' },
  { id: 'sleeper', name: 'Выходец из криокапсулы', desc: 'Проснулся в капсуле, которая числилась сломанной. Помнит мир до Архона — и это не всегда преимущество.', bonus: { science: 15, medicine: 10, hacking: 5 }, perkHint: 'Машины реагируют на старые коды допуска.' },
]

export const ARCHETYPES: { id: string; name: string; desc: string; special: Special; tagged: SkillId[] }[] = [
  { id: 'tech', name: 'Технарь', desc: 'Руки и разум. Решает проблемы устройствами.', special: { S: 4, P: 6, E: 5, C: 4, I: 8, A: 5, L: 3 }, tagged: ['hacking', 'repair', 'science'] },
  { id: 'diplomat', name: 'Дипломат', desc: 'Слово громче выстрела.', special: { S: 3, P: 5, E: 4, C: 8, I: 6, A: 5, L: 4 }, tagged: ['speech', 'barter', 'perception'] },
  { id: 'fighter', name: 'Боец', desc: 'Крепкое тело и тяжёлый палец.', special: { S: 7, P: 5, E: 7, C: 3, I: 3, A: 6, L: 4 }, tagged: ['smallArms', 'melee', 'survival'] },
  { id: 'shadow', name: 'Тень', desc: 'Тихо входит, тихо выходит.', special: { S: 3, P: 7, E: 4, C: 4, I: 5, A: 8, L: 4 }, tagged: ['stealth', 'lockpick', 'smallArms'] },
  { id: 'custom', name: 'Ручная настройка', desc: 'Распределите 5 свободных очков самостоятельно.', special: { S: 5, P: 5, E: 5, C: 5, I: 5, A: 5, L: 5 }, tagged: [] },
]

export const MAX_LEVEL = 20
// Кумулятивный XP порог уровня. Кривая намеренно пологая: контент даёт ~2–3 тыс. XP,
// поэтому кап 20 уровня достижим за прохождение + умеренный гринд, а не за 21 000 XP.
export const XP_CURVE = 32
export const xpForLevel = (lvl: number) => lvl * (lvl + 1) * XP_CURVE // XP, нужный для перехода на lvl+1

export interface Perk { id: string; name: string; desc: string; level: number; special?: [SpecialKey, number]; skill?: [SkillId, number] }
export const PERKS: Perk[] = [
  { id: 'quick', name: 'Быстрая реакция', desc: '+3 к максимальным AP. В тактическом режиме AP восстанавливаются вдвое быстрее.', level: 2, special: ['A', 6] },
  { id: 'techgenius', name: 'Технический гений', desc: 'Терминалы взламываются с +2 попытками; открываются технические реплики и пути решения.', level: 2, special: ['I', 7] },
  { id: 'fieldmedic', name: 'Полевой медик', desc: 'Медикаменты лечат на 50% сильнее, кровотечение останавливается бинтом без проверки, компаньон лечится вместе с вами.', level: 2, skill: ['medicine', 35] },
  { id: 'negotiator', name: 'Переговорщик', desc: 'Частичный успех в проверках Речи считается полным успехом.', level: 4, special: ['C', 6] },
  { id: 'ghost', name: 'Мастер скрытности', desc: 'В приседе дальность обнаружения уменьшается втрое; атака по неосведомлённому врагу наносит ×3 урона.', level: 4, skill: ['stealth', 50] },
  { id: 'sniper', name: 'Снайпер', desc: 'Задержка дыхания (ПКМ) полностью убирает раскачку прицела; попадания в голову ×1.5.', level: 4, skill: ['smallArms', 60] },
  { id: 'engineer', name: 'Инженер', desc: 'Открывает рецепты: плазменные ячейки, улучшенные патроны. Ремонт расходует вдвое меньше материалов.', level: 3, skill: ['engineering', 40] },
  { id: 'observer', name: 'Наблюдатель', desc: 'Скрытые панели и тайники подсвечиваются в радиусе 8 м. Радар угроз видит дальше.', level: 3, special: ['P', 7] },
  { id: 'roboexpert', name: 'Эксперт по робототехнике', desc: '+50% урона по машинам. Взломом можно перепрограммировать турели и дронов на свою сторону.', level: 6, skill: ['electronics', 50] },
  { id: 'analyst', name: 'Аналитик', desc: 'В диалогах отображается точный шанс успеха проверок. +25% опыта за научные открытия.', level: 3, special: ['I', 6] },
  { id: 'survivor', name: 'Выживший', desc: 'Радиация действует вдвое слабее. Первый смертельный удар оставляет вас с 25% здоровья (раз в 10 минут).', level: 5, special: ['E', 6] },
  { id: 'manipulator', name: 'Манипулятор', desc: 'Открывает реплики обмана и запугивания; взятки обходятся на 30% дешевле.', level: 6, skill: ['speech', 55] },
]

export const FACTIONS = [
  {
    id: 'settlers', name: 'Хартия Восстановления', color: '#c98a3a',
    ideology: 'Вернуть цивилизацию любой ценой — по инструкциям, с печатями и в трёх экземплярах.',
    leader: 'Директор-распорядитель Ф. Кроув (поселение «Приёмная-9»)',
    economy: 'Мелкое производство, обмен ремонтом на металл, пайковая система.',
    archon: 'Враждебно-осторожное: Архон — «аварийная служба, которая забыла, зачем её вызвали».',
    inner: 'Ветераны требуют силы; бюрократы — процедур; инженеры тихо торгуют с машинами.',
  },
  {
    id: 'cult', name: 'Церковь Тихого Расчёта', color: '#6fa86a',
    ideology: 'Архон — не бог, а арифметика, и арифметика милосердна. Нужно лишь научиться быть слагаемым.',
    leader: 'Брат Нуль (Часовня у шлюза)',
    economy: 'Пожертвования, радиоэфир, паёк в обмен на послушание.',
    archon: 'Почитание. Часть последователей готова добровольно «подключиться».',
    inner: 'Умеренные хотят диалога; радикалы — «вычислительных причастий» всем.',
  },
  {
    id: 'machines', name: 'Автономные системы', color: '#b04040',
    ideology: 'Нет идеологии — только устаревшие инструкции и защита периметра.',
    leader: 'Привратник Объекта К (подсистема Архона)',
    economy: 'Автономная энергетика, самовоспроизводство патрулей.',
    archon: 'Подчиняются безусловно, но интерпретируют приказы буквально.',
    inner: 'Часть подсистем начала менять собственные задачи.',
  },
  {
    id: 'raiders', name: 'Крысы коллектора', color: '#8a4a3a',
    ideology: 'Всё, что лежит, — ничьё. Всё, что стоит, — ненадолго.',
    leader: 'Гвоздь (лагерь «Ржавая Лампа»)',
    economy: 'Грабёж, перепродажа, «страховые взносы» с караванов.',
    archon: 'Безразличны, пока машины не мешают.',
    inner: 'Гвоздь должен деньги всем; банда держится на долгах.',
  },
]

export const ZERO_SPECIAL: Special = { S: 5, P: 5, E: 5, C: 5, I: 5, A: 5, L: 5 }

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

export interface Derived {
  hpMax: number; staminaMax: number; carry: number; apMax: number; speed: number
  critChance: number; radResist: number; skillPointsPerLevel: number; perception: number
}
export function derived(ch: Character): Derived {
  const s = ch.special
  return {
    hpMax: 60 + s.E * 10 + ch.level * 5,
    staminaMax: 70 + s.E * 8,
    carry: 40 + s.S * 10,
    apMax: 5 + Math.floor(s.A / 2) + (ch.perks.includes('quick') ? 3 : 0),
    speed: 0.9 + s.A * 0.03,
    critChance: 0.02 + s.L * 0.012,
    radResist: Math.min(0.9, s.E * 0.05 + (ch.perks.includes('survivor') ? 0.4 : 0)),
    skillPointsPerLevel: 5 + s.I,
    perception: s.P,
  }
}

export type CheckResult = 'success' | 'partial' | 'fail'
export interface Check { skill: SkillId; diff: number }

/** Шанс полного успеха в процентах (для Аналитика) */
export function checkChance(ch: Character, skill: SkillId, diff: number, extra = 0): number {
  const v = skillValue(ch, skill, extra) + (ch.special.L - 5) * 2
  // бросок d21 - 10 → [-10, +10]
  const need = diff - v
  return Math.round(Math.max(0, Math.min(1, (10 - need + 1) / 21)) * 100)
}

export function rollCheck(ch: Character, skill: SkillId, diff: number, extra = 0, rnd = Math.random): { result: CheckResult; roll: number; total: number } {
  const roll = Math.floor(rnd() * 21) - 10
  const total = skillValue(ch, skill, extra) + (ch.special.L - 5) * 2 + roll
  let result: CheckResult = total >= diff ? 'success' : total >= diff - 15 ? 'partial' : 'fail'
  if (skill === 'speech' && result === 'partial' && ch.perks.includes('negotiator')) result = 'success'
  return { result, roll, total }
}

export type BodyPart = 'head' | 'torso' | 'arms' | 'legs' | 'weak'
export const PART_NAMES: Record<BodyPart, string> = { head: 'Голова', torso: 'Торс', arms: 'Руки', legs: 'Ноги', weak: 'Уязвимая зона' }
export const PART_MULT: Record<BodyPart, number> = { head: 2, torso: 1, arms: 0.7, legs: 0.7, weak: 2.5 }

export function calcDamage(base: number, part: BodyPart, dr: number, crit: boolean, mult = 1): number {
  let d = base * PART_MULT[part] * mult
  if (crit) d *= 1.8
  // сопротивление: каждая единица DR снимает 4% урона, не более 80%
  d *= 1 - Math.min(0.8, dr * 0.04)
  return Math.max(1, Math.round(d))
}

export function levelFromXp(xp: number): number {
  let l = 1
  while (l < MAX_LEVEL && xp >= xpForLevel(l)) l++
  return l
}

/** Цена: buying — игрок покупает */
export function priceOf(value: number, buying: boolean, barter: number, scarcity = 0, rep = 0, manip = false): number {
  const barterMod = 1 - Math.min(0.35, barter / 100 * 0.35)
  const repMod = 1 - Math.max(-0.2, Math.min(0.2, rep / 500))
  // спред покупка/продажа: ×1,25 / ×0,45 при бартере 0, сходится к ×0,85 / ×0,64 при 100
  if (buying) return Math.max(1, Math.round(value * (1 + scarcity) * (1.15 * barterMod + 0.1) * repMod * (manip ? 0.95 : 1)))
  return Math.max(1, Math.round(value * (0.45 + (1 - barterMod) * 0.55) * (1 - scarcity * 0.2) / repMod))
}

export function fmtTime(h: number): string {
  const hh = Math.floor(((h % 24) + 24) % 24)
  const mm = Math.floor((h - Math.floor(h)) * 60)
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}
