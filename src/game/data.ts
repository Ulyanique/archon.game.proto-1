// Контент ARCHON, описанный данными: предметы, оружие, противники, рецепты
import type { SkillId } from './rules'

export type ItemCat = 'weapon' | 'ammo' | 'armor' | 'clothes' | 'medicine' | 'tool' | 'component' | 'electronics' | 'document' | 'artifact' | 'key' | 'food' | 'water' | 'quest'
export const CAT_NAMES: Record<ItemCat, string> = {
  weapon: 'Оружие', ammo: 'Боеприпасы', armor: 'Броня', clothes: 'Одежда', medicine: 'Медикаменты', tool: 'Инструменты',
  component: 'Компоненты', electronics: 'Электроника', document: 'Документы', artifact: 'Артефакты', key: 'Ключи', food: 'Еда', water: 'Вода', quest: 'Квестовые',
}
export interface UseEffect { heal?: number; food?: number; water?: number; rad?: number; bleed?: boolean; infection?: boolean; stamina?: number; message?: string }
export interface Item {
  id: string; name: string; cat: ItemCat; weight: number; value: number; desc: string
  use?: UseEffect; dr?: number; tags?: string[]; maxStack?: number; quest?: boolean
}

const I = (id: string, name: string, cat: ItemCat, weight: number, value: number, desc: string, extra: Partial<Item> = {}): Item => ({ id, name, cat, weight, value, desc, ...extra })

export const ITEMS: Record<string, Item> = Object.fromEntries([
  I('w_pistol', 'Пистолет «Скарабей»', 'weapon', 1.2, 180, 'Надёжный 9-мм полуавтомат довоенной сборки. Затвор любит смазку.', { tags: ['pistol'] }),
  I('w_smg', 'ПП «Шершень»', 'weapon', 2.8, 420, 'Скорострельный пистолет-пулемёт. Тратит патроны быстрее, чем вы успеваете о них пожалеть.', { tags: ['auto'] }),
  I('w_shotgun', 'Дробовик «Молот»', 'weapon', 3.6, 380, 'Помповый дробовик. Восемь дробин, одно решение.', { tags: ['shotgun'] }),
  I('w_rifle', 'Винтовка «Страж»', 'weapon', 4.1, 560, 'Военная винтовка Хартии. Точная и тяжёлая.', { tags: ['rifle'] }),
  I('w_sniper', 'Система «Тихая Игла»', 'weapon', 5.5, 1400, 'Снайперская система с баллистическим вычислителем. Пуля падает — вы это учитываете.', { tags: ['sniper'] }),
  I('w_plasma', 'Излучатель «Люмен»', 'weapon', 3.2, 1100, 'Энергетическое оружие. Медленный сгусток плазмы, не знающий баллистического падения.', { tags: ['energy'] }),
  I('w_crowbar', 'Монтировка', 'weapon', 2.2, 40, 'Универсальный инструмент: открывает ящики, двери и вопросы.', { tags: ['melee'] }),
  I('g_frag', 'Осколочная граната', 'weapon', 0.6, 90, 'Бросается (G). Взрыв толкает всё вокруг по законам импульса.', { tags: ['throw'] }),
  I('a_9mm', 'Патроны 9 мм', 'ammo', 0.02, 2, 'Стандартный боеприпас.'),
  I('a_762', 'Патроны 7.62', 'ammo', 0.04, 4, 'Винтовочный боеприпас.'),
  I('a_12g', 'Картечь 12 калибра', 'ammo', 0.05, 4, 'Патроны для дробовика.'),
  I('a_50', 'Патроны .338', 'ammo', 0.06, 9, 'Снайперские патроны.'),
  I('a_cell', 'Энергоячейка', 'ammo', 0.2, 25, 'Стандартный накопитель энергии.', { tags: ['energy', 'technology'] }),
  I('ar_jumpsuit', 'Комбинезон техника', 'clothes', 1.5, 60, 'Серый комбинезон с карманами. Сопротивление 1.', { dr: 1 }),
  I('ar_coat', 'Плащ курьера', 'clothes', 2, 120, 'Непромокаемый плащ с отражателями. Сопротивление 2.', { dr: 2 }),
  I('ar_plates', 'Бронежилет «Бастион»', 'armor', 8, 520, 'Керамические пластины на тканевой основе. Сопротивление 6.', { dr: 6 }),
  I('ar_exo', 'Лёгкий каркас Хартии', 'armor', 11, 1300, 'Композитный каркас. Сопротивление 9.', { dr: 9 }),
  I('m_stim', 'Стимпак', 'medicine', 0.2, 55, 'Восстанавливает 45 здоровья и останавливает кровотечение.', { use: { heal: 45, bleed: true } }),
  I('m_bandage', 'Бинт', 'medicine', 0.1, 12, 'Останавливает кровотечение, +10 здоровья.', { use: { heal: 10, bleed: true } }),
  I('m_antibio', 'Антибиотик', 'medicine', 0.1, 40, 'Лечит инфекцию.', { use: { infection: true } }),
  I('m_radaway', 'Антирад «Чистка»', 'medicine', 0.3, 60, 'Снижает радиационное облучение на 60.', { use: { rad: -60 } }),
  I('f_ration', 'Паёк ОП-9', 'food', 0.4, 8, 'Пайковый брикет со вкусом «питательный». Срок годности: «действительна».', { use: { food: 35 } }),
  I('f_noodle', 'Лапша быстрого приготовления', 'food', 0.3, 6, 'Срок годности бессрочный — производитель не предполагал, что так долго.', { use: { food: 25, water: -5 } }),
  I('d_water', 'Бутылка воды', 'water', 0.5, 6, 'Чистая вода. Редкость.', { use: { water: 40 } }),
  I('d_volt', 'Газировка «Вольт»', 'water', 0.4, 10, 'Кофеин, сахар и неизвестный элемент. +стамина.', { use: { water: 15, stamina: 60, rad: 5 } }),
  I('t_lockpick', 'Набор отмычек', 'tool', 0.2, 35, '+15 к Взлому замков, пока в инвентаре.', { tags: ['bonus:lockpick:15'] }),
  I('t_toolkit', 'Набор инструментов', 'tool', 2.5, 90, '+15 к Ремонту, пока в инвентаре.', { tags: ['bonus:repair:15'] }),
  I('t_hackkit', 'Взломщик «Червь»', 'tool', 0.8, 140, '+15 к Взлому систем, пока в инвентаре.', { tags: ['bonus:hacking:15'] }),
  I('t_scanner', 'Полевой сканер', 'tool', 0.6, 160, '+10 к Науке и Наблюдательности.', { tags: ['bonus:science:10', 'bonus:perception:10'] }),
  I('c_scrap', 'Металлолом', 'component', 0.5, 4, 'Куски металла. Основа любой экономики.'),
  I('c_circuit', 'Электронные платы', 'component', 0.1, 18, 'Всё ещё ценятся больше золота.'),
  I('c_chem', 'Химикаты', 'component', 0.2, 10, 'Реактивы, растворители, кислоты.'),
  I('c_powder', 'Порох', 'component', 0.1, 6, 'Ингредиент для боеприпасов.'),
  I('e_battery', 'Аккумулятор', 'electronics', 1.2, 45, 'Ёмкий промышленный аккумулятор.'),
  I('e_relay', 'Реле-стабилизатор', 'electronics', 0.4, 70, 'Запчасть для высоковольтных систем. Старая, но живая.'),
  I('doc_harper', 'Дневник А. Харпера (фрагмент)', 'document', 0.1, 0, 'Почерк торопливый. «Мы спросили у системы, как сделать лучше. Она ответила вопросом».', { quest: true }),
  I('doc_recipe_ammo', 'Чертежи: сборка боеприпасов', 'document', 0.1, 30, 'Открывает рецепты патронов в мастерской.'),
  I('doc_form27', 'Бланк 27-Б (заполненный)', 'document', 0.1, 5, 'Заявление на получение права подать заявление.', { quest: true }),
  I('doc_form27_blank', 'Бланк 27-Б (пустой)', 'document', 0.1, 1, 'В трёх экземплярах. Копирки нет.', { quest: true }),
  I('art_shunt', 'Нейрошунт «Эхо»', 'artifact', 0.3, 800, 'Интерфейс прямого подключения к вычислительным мозгам. Тёплый на ощупь.'),
  I('art_mira', 'Образец «MIRA-7» (запечатан)', 'artifact', 1.0, 0, 'Контейнер с культурой нейронной ткани. Иногда на нём конденсат — как дыхание.', { quest: true }),
  I('k_archive', 'Карта допуска «ОБЪЕКТ К»', 'key', 0.1, 0, 'Электронный пропуск уровня «технический персонал».', { quest: true }),
  I('k_gate', 'Разрешение на проход (штамп)', 'key', 0.1, 0, 'Печать есть, смысл утрачен.', { quest: true }),
  I('q_package', 'Посылка Макса', 'quest', 0.8, 0, 'Запечатанный пакет. Адресат: «Тому, кто больше заплатит».', { quest: true }),
  I('q_ledger', 'Долговая книга Гвоздя', 'quest', 0.3, 0, 'Записи долгов. Должен — почти всем.', { quest: true }),
  I('m_antidote', 'Антидот «Сухой лист»', 'medicine', 0.2, 70, 'Снимает отравление ядом роевика и останавливает кровотечение.', { use: { heal: 20, bleed: true } }),
  I('f_jerky', 'Вяленое мясо «Трофей»', 'food', 0.3, 14, 'Что-то из пустоши, хорошо просушенное. Питательно и подозрительно.', { use: { food: 45, water: -5 } }),
  I('c_resin', 'Смола «Эхо»', 'component', 0.15, 26, 'Тягучая биомасса из логова мутанта. Держит заряд и заживляет ткань.'),
  I('e_scope', 'Баллистический дальномер', 'electronics', 0.5, 190, '+8 к Стрелковому оружию и +5 к Наблюдательности.', { tags: ['bonus:smallArms:8', 'bonus:perception:5'] }),
  I('ar_plate_carrier', 'Разгрузка «Скала»', 'armor', 6.5, 460, 'Лёгкая разгрузка с кевларовыми вставками. Сопротивление 5.', { dr: 5 }),
  I('doc_keeper_log', 'Журнал Хранителя', 'document', 0.2, 120, 'Технические записи шагохода: «цель — человек, приоритет — сохранить».'),
].map((i) => [i.id, i]))

export interface WeaponDef {
  id: string; name: string; type: 'pistol' | 'auto' | 'shotgun' | 'rifle' | 'sniper' | 'energy' | 'melee' | 'throw'
  dmg: number; pellets: number; rpm: number; mag: number; ammo: string | null; spread: number; vel: number
  ap: number; reload: number; range: number; zoom: number; auto: boolean; recoil: number; noise: number
  skill: SkillId; mass: number; color: string; len: number; tracer: string; gravity: boolean
}
const W = (w: WeaponDef) => w
export const WEAPONS: Record<string, WeaponDef> = {
  w_pistol: W({ id: 'w_pistol', name: 'Скарабей', type: 'pistol', dmg: 20, pellets: 1, rpm: 380, mag: 12, ammo: 'a_9mm', spread: 1.1, vel: 380, ap: 3, reload: 1.3, range: 80, zoom: 1.3, auto: false, recoil: 1, noise: 55, skill: 'smallArms', mass: 0.008, color: '#2a2d30', len: 0.28, tracer: '#ffd48a', gravity: true }),
  w_smg: W({ id: 'w_smg', name: 'Шершень', type: 'auto', dmg: 11, pellets: 1, rpm: 780, mag: 30, ammo: 'a_9mm', spread: 2.2, vel: 400, ap: 2, reload: 1.8, range: 70, zoom: 1.25, auto: true, recoil: 0.7, noise: 70, skill: 'smallArms', mass: 0.008, color: '#232629', len: 0.42, tracer: '#ffd48a', gravity: true }),
  w_shotgun: W({ id: 'w_shotgun', name: 'Молот', type: 'shotgun', dmg: 18, pellets: 8, rpm: 70, mag: 6, ammo: 'a_12g', spread: 4.6, vel: 320, ap: 4, reload: 2.4, range: 40, zoom: 1.2, auto: false, recoil: 2.6, noise: 85, skill: 'smallArms', mass: 0.004, color: '#3a2e24', len: 0.7, tracer: '#ffb870', gravity: true }),
  w_rifle: W({ id: 'w_rifle', name: 'Страж', type: 'rifle', dmg: 42, pellets: 1, rpm: 210, mag: 10, ammo: 'a_762', spread: 0.5, vel: 720, ap: 4, reload: 2.2, range: 200, zoom: 2, auto: false, recoil: 1.8, noise: 90, skill: 'smallArms', mass: 0.012, color: '#2b2e28', len: 0.85, tracer: '#ffe0a8', gravity: true }),
  w_sniper: W({ id: 'w_sniper', name: 'Тихая Игла', type: 'sniper', dmg: 120, pellets: 1, rpm: 48, mag: 5, ammo: 'a_50', spread: 0.08, vel: 950, ap: 6, reload: 3, range: 500, zoom: 5, auto: false, recoil: 3.4, noise: 100, skill: 'smallArms', mass: 0.02, color: '#1c1f22', len: 1.1, tracer: '#fff1cc', gravity: true }),
  w_plasma: W({ id: 'w_plasma', name: 'Люмен', type: 'energy', dmg: 36, pellets: 1, rpm: 160, mag: 20, ammo: 'a_cell', spread: 0.9, vel: 85, ap: 4, reload: 1.6, range: 120, zoom: 1.4, auto: false, recoil: 0.8, noise: 45, skill: 'heavy', mass: 0.001, color: '#26382f', len: 0.5, tracer: '#7dffa0', gravity: false }),
  w_crowbar: W({ id: 'w_crowbar', name: 'Монтировка', type: 'melee', dmg: 26, pellets: 1, rpm: 90, mag: 0, ammo: null, spread: 0, vel: 0, ap: 3, reload: 0, range: 2.3, zoom: 1, auto: false, recoil: 0, noise: 20, skill: 'melee', mass: 0, color: '#5a4a3a', len: 0.65, tracer: '#fff', gravity: false }),
  g_frag: W({ id: 'g_frag', name: 'Граната', type: 'throw', dmg: 130, pellets: 1, rpm: 40, mag: 0, ammo: null, spread: 0, vel: 14, ap: 4, reload: 0, range: 30, zoom: 1, auto: false, recoil: 0, noise: 30, skill: 'heavy', mass: 0, color: '#3b4a2c', len: 0.14, tracer: '#fff', gravity: true }),
}
export const FISTS: WeaponDef = { id: 'fists', name: 'Кулаки', type: 'melee', dmg: 9, pellets: 1, rpm: 120, mag: 0, ammo: null, spread: 0, vel: 0, ap: 2, reload: 0, range: 1.9, zoom: 1, auto: false, recoil: 0, noise: 10, skill: 'unarmed', mass: 0, color: '#caa', len: 0.2, tracer: '#fff', gravity: false }

export type EnemyKind = 'human' | 'robot' | 'beast' | 'drone' | 'turret'
/** силуэт для модели: 'swarm' — низкий многолапый зверь, 'keeper' — тяжёлый шагоход */
export type EnemyBuild = 'swarm' | 'heavy'
export interface EnemyDef {
  id: string; name: string; hp: number; dr: number; speed: number; kind: EnemyKind; faction: string
  weapon: { dmg: number; rpm: number; range: number; vel: number; spread: number; pellets?: number; color: string; melee?: boolean }
  xp: number; loot: [string, number, number][]; scale?: number; color: string; accent: string; hover?: number; machine: boolean
  build?: EnemyBuild
}
export const ENEMIES: Record<string, EnemyDef> = {
  raider: { id: 'raider', name: 'Крыса коллектора', hp: 70, dr: 1, speed: 3.6, kind: 'human', faction: 'raiders', weapon: { dmg: 12, rpm: 260, range: 35, vel: 300, spread: 4, color: '#ffcf80' }, xp: 40, machine: false, color: '#5a4a3c', accent: '#8a5a3a', loot: [['a_9mm', 6, 18], ['f_ration', 0, 1], ['c_scrap', 1, 3], ['m_bandage', 0, 1]] },
  raider_heavy: { id: 'raider_heavy', name: 'Громила-вымогатель', hp: 150, dr: 4, speed: 2.8, kind: 'human', faction: 'raiders', weapon: { dmg: 8, rpm: 90, range: 22, vel: 260, spread: 7, pellets: 7, color: '#ffb060' }, xp: 80, scale: 1.12, machine: false, color: '#3c3430', accent: '#7a3a2a', loot: [['a_12g', 4, 10], ['m_stim', 0, 1], ['c_powder', 1, 3]] },
  sentry: { id: 'sentry', name: 'Дозорный дрон', hp: 45, dr: 2, speed: 4.6, kind: 'drone', faction: 'machines', weapon: { dmg: 9, rpm: 300, range: 38, vel: 90, spread: 2.5, color: '#ff5a3a' }, xp: 50, hover: 2.6, machine: true, color: '#33383c', accent: '#ff4a2a', loot: [['c_circuit', 1, 3], ['c_scrap', 1, 2], ['a_cell', 0, 1]] },
  walker: { id: 'walker', name: 'Страж-ходок', hp: 190, dr: 6, speed: 3.1, kind: 'robot', faction: 'machines', weapon: { dmg: 20, rpm: 150, range: 45, vel: 110, spread: 1.6, color: '#ff8a3a' }, xp: 120, scale: 1.2, machine: true, color: '#3c4044', accent: '#ff8a1a', loot: [['c_circuit', 2, 5], ['e_battery', 0, 1], ['c_scrap', 3, 6], ['a_cell', 1, 3]] },
  turret: { id: 'turret', name: 'Автотурель', hp: 100, dr: 5, speed: 0, kind: 'turret', faction: 'machines', weapon: { dmg: 11, rpm: 420, range: 50, vel: 120, spread: 2, color: '#ff4a2a' }, xp: 70, machine: true, color: '#34383a', accent: '#ff3a1a', loot: [['c_circuit', 1, 3], ['a_cell', 0, 2]] },
  sniper_cult: { id: 'sniper_cult', name: 'Снайпер-культист', hp: 60, dr: 2, speed: 3.2, kind: 'human', faction: 'raiders', weapon: { dmg: 34, rpm: 40, range: 120, vel: 900, spread: 0.6, color: '#ffe0a8' }, xp: 110, scale: 1, machine: false, color: '#4a4436', accent: '#b03a2a', loot: [['a_762', 4, 10], ['e_scope', 0, 1], ['m_bandage', 0, 1]] },
  swarm: { id: 'swarm', name: 'Роевик', hp: 55, dr: 1, speed: 5.4, kind: 'beast', faction: 'machines', weapon: { dmg: 9, rpm: 160, range: 2.2, vel: 0, spread: 0, color: '#fff', melee: true }, xp: 60, scale: 0.8, machine: false, build: 'swarm', color: '#3a4a3c', accent: '#8aff4a', loot: [['c_chem', 1, 3], ['c_resin', 0, 2]] },
  keeper: { id: 'keeper', name: 'Шагоход-«Хранитель»', hp: 320, dr: 9, speed: 2.2, kind: 'robot', faction: 'machines', weapon: { dmg: 26, rpm: 110, range: 52, vel: 130, spread: 2.4, color: '#ff9a3a' }, xp: 260, scale: 1.35, machine: true, build: 'heavy', color: '#3a3e42', accent: '#ffa020', loot: [['c_circuit', 3, 6], ['e_battery', 1, 2], ['doc_keeper_log', 0, 1], ['c_scrap', 4, 8]] },
  echo: { id: 'echo', name: 'Мутант-«Эхо»', hp: 210, dr: 4, speed: 3.0, kind: 'human', faction: 'raiders', weapon: { dmg: 20, rpm: 48, range: 18, vel: 220, spread: 9, pellets: 3, color: '#c08aff' }, xp: 190, scale: 1.18, machine: false, color: '#4a3c52', accent: '#a06ad0', loot: [['c_resin', 1, 3], ['m_antidote', 0, 1], ['c_chem', 1, 3]] },
  hound: { id: 'hound', name: 'Лабораторный гончак', hp: 85, dr: 0, speed: 6.4, kind: 'beast', faction: 'raiders', weapon: { dmg: 14, rpm: 100, range: 2.1, vel: 0, spread: 0, color: '#fff', melee: true }, xp: 55, scale: 0.9, machine: false, color: '#3a4636', accent: '#a8ff7a', loot: [['c_chem', 1, 3]] },
}

export interface Recipe { id: string; name: string; needs: Record<string, number>; gives: [string, number]; skill?: [SkillId, number]; req?: string; perk?: string; note?: string }
export const RECIPES: Recipe[] = [
  { id: 'r_9mm', name: 'Патроны 9 мм ×12', needs: { c_scrap: 1, c_powder: 1 }, gives: ['a_9mm', 12], skill: ['engineering', 15], req: 'doc_recipe_ammo' },
  { id: 'r_762', name: 'Патроны 7.62 ×8', needs: { c_scrap: 2, c_powder: 2 }, gives: ['a_762', 8], skill: ['engineering', 25], req: 'doc_recipe_ammo' },
  { id: 'r_12g', name: 'Картечь ×6', needs: { c_scrap: 1, c_powder: 2 }, gives: ['a_12g', 6], skill: ['engineering', 20], req: 'doc_recipe_ammo' },
  { id: 'r_cell', name: 'Энергоячейка ×2', needs: { c_circuit: 2, e_battery: 1 }, gives: ['a_cell', 2], skill: ['electronics', 35], perk: 'engineer' },
  { id: 'r_stim', name: 'Стимпак', needs: { c_chem: 3, m_bandage: 1 }, gives: ['m_stim', 1], skill: ['medicine', 30] },
  { id: 'r_bandage', name: 'Бинт ×2', needs: { c_chem: 1, c_scrap: 1 }, gives: ['m_bandage', 2] },
  { id: 'r_radaway', name: 'Антирад', needs: { c_chem: 4 }, gives: ['m_radaway', 1], skill: ['science', 30] },
  { id: 'r_frag', name: 'Осколочная граната', needs: { c_scrap: 3, c_powder: 3 }, gives: ['g_frag', 1], skill: ['engineering', 30] },
  { id: 'r_lockpick', name: 'Набор отмычек', needs: { c_scrap: 2 }, gives: ['t_lockpick', 1], skill: ['lockpick', 20] },
  { id: 'r_hack', name: 'Взломщик «Червь»', needs: { c_circuit: 3, e_battery: 1 }, gives: ['t_hackkit', 1], skill: ['electronics', 40] },
]

export const SCRAP_YIELD: Record<string, [string, number][]> = {
  w_pistol: [['c_scrap', 2]], w_smg: [['c_scrap', 3], ['c_circuit', 1]], w_shotgun: [['c_scrap', 3]], w_rifle: [['c_scrap', 4]],
  w_plasma: [['c_circuit', 3], ['c_scrap', 2]], e_battery: [['c_chem', 2], ['c_scrap', 1]], t_scanner: [['c_circuit', 2]], ar_plates: [['c_scrap', 5]],
  t_hackkit: [['c_circuit', 2]], d_volt: [['c_chem', 1]], e_scope: [['c_circuit', 2]], ar_plate_carrier: [['c_scrap', 4]],
}
