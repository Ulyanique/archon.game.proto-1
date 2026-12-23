import type { KitKind } from '../src/engine/kit-contract'
import type { EditorModel } from '../src/engine/level-editor/document'
import { FACTIONS } from '../src/game/rules'
import { ITEMS } from '../src/game/data'
import { LORE, NPCS, QUESTS, SHOPS, TERMINALS, type Eff } from '../src/game/story'

export const KIT_MODELS: KitKind[] = [
  'workbench', 'partsBin', 'cableTray', 'flue', 'bench', 'civicBench', 'pallet', 'supplyStack',
  'medicalCabinet', 'medicalBed', 'sink', 'radiator', 'utilityBox', 'wallVent', 'bulkhead', 'window',
  'streetLamp', 'planter', 'bin', 'marketStall', 'waitingCanopy', 'tree', 'poplar', 'downpipe', 'drainChannel', 'roadsideRubble',
  'sign-workshop', 'sign-clinic', 'sign-admin', 'sign-market', 'sign-bar', 'sign-gate', 'sign-residential',
]

export const ENEMY_OPTIONS: Array<[string, string]> = [
  ['raider', 'Налётчик'], ['raider_heavy', 'Тяжёлый налётчик'], ['sentry', 'Часовой'], ['walker', 'Шагоход'],
  ['turret', 'Турель'], ['sniper_cult', 'Культист-снайпер'], ['swarm', 'Рой'], ['keeper', 'Хранитель'], ['echo', 'Эхо'], ['hound', 'Гончая'],
]
export const ITEM_OPTIONS: Array<[string, string]> = Object.entries(ITEMS).map(([id, item]) => [id, item.name])
export const EFFECT_TYPES: Array<[Eff['t'], string]> = [
  ['flag', 'Установить флаг'], ['give', 'Выдать предмет'], ['take', 'Забрать предмет'], ['money', 'Кредиты'], ['xp', 'Опыт'],
  ['rep', 'Репутация фракции'], ['quest', 'Перевести квест на этап'], ['done', 'Завершить квест'], ['approval', 'Одобрение Киры'],
  ['recruit', 'Присоединить Киру'], ['dismiss', 'Отпустить Киру'], ['shop', 'Открыть торговлю'], ['msg', 'Показать сообщение'],
  ['lore', 'Открыть запись лора'], ['hostile', 'Сделать NPC враждебным'], ['power', 'Установить питание'], ['econ', 'Изменить запасы'],
  ['heal', 'Полностью вылечить'], ['terminal', 'Открыть терминал'], ['secret', 'Засчитать секрет'], ['peace', 'Установить мир с машинами'],
]
export const EFFECT_FIELD_LABELS: Record<string, string> = {
  t: 'Тип', k: 'Ключ флага', v: 'Значение', id: 'Каталог', n: 'Количество', f: 'Фракция', stage: 'Этап квеста',
  outcome: 'Исход', text: 'Текст', npc: 'NPC', res: 'Ресурс',
}

export type QuestStageCatalog = Record<string, { stages: Record<string, string>; title?: string; cat?: string }>

export function defaultEffect(type: Eff['t'], questDefs: QuestStageCatalog = QUESTS): Eff {
  const firstItem = ITEM_OPTIONS[0]?.[0] ?? 'f_ration'
  const firstQuest = Object.keys(questDefs)[0] ?? ''
  const firstStage = Object.keys(questDefs[firstQuest]?.stages ?? {})[0] ?? ''
  switch (type) {
    case 'flag': return { t: type, k: 'new_flag', v: true }
    case 'give': case 'take': return { t: type, id: firstItem, n: 1 }
    case 'money': case 'xp': case 'approval': return { t: type, n: 1 }
    case 'rep': return { t: type, f: FACTIONS[0].id, n: 1 }
    case 'quest': return { t: type, id: firstQuest, stage: firstStage }
    case 'done': return { t: type, id: firstQuest, outcome: 'completed' }
    case 'recruit': case 'dismiss': case 'heal': case 'secret': case 'peace': return { t: type }
    case 'shop': return { t: type, id: Object.keys(SHOPS)[0] }
    case 'msg': return { t: type, text: 'Сообщение игроку' }
    case 'lore': return { t: type, id: Object.keys(LORE)[0] }
    case 'hostile': return { t: type, npc: Object.keys(NPCS)[0] }
    case 'power': return { t: type, v: 1 }
    case 'econ': return { t: type, res: 'energy', n: 1 }
    case 'terminal': return { t: type, id: Object.keys(TERMINALS)[0] }
  }
}

export function effectFieldOptions(effect: Eff, key: string, questDefs: QuestStageCatalog = QUESTS): Array<[string, string]> | null {
  if (effect.t === 'flag' && key === 'v') return [['true', 'Включить'], ['false', 'Выключить']]
  if (key === 'f') return FACTIONS.map((faction) => [faction.id, faction.name])
  if (key === 'npc' && effect.t === 'hostile') return Object.entries(NPCS).map(([id, npc]) => [id, npc.name])
  if (key === 'res' && effect.t === 'econ') return [['energy', 'Энергия'], ['food', 'Еда'], ['water', 'Вода'], ['metal', 'Металл'], ['electronics', 'Электроника'], ['medical', 'Медицина']]
  if (key !== 'id') return null
  if (effect.t === 'give' || effect.t === 'take') return ITEM_OPTIONS
  if (effect.t === 'quest' || effect.t === 'done') return Object.entries(questDefs).map(([id, quest]) => [id, `${quest.cat ?? 'Уровень'} · ${quest.title ?? id}`])
  if (effect.t === 'shop') return Object.entries(SHOPS).map(([id, shop]) => [id, shop.name])
  if (effect.t === 'lore') return Object.entries(LORE).map(([id, entry]) => [id, entry.title])
  if (effect.t === 'terminal') return Object.entries(TERMINALS).map(([id, terminal]) => [id, terminal.title])
  return null
}

export const INTERACTIVE_OPTIONS: Record<'prop' | 'door' | 'container' | 'terminal' | 'device' | 'lift' | 'trigger', Array<[string, string]>> = {
  prop: [['crate', 'Физический ящик'], ['barrel', 'Физическая бочка']],
  door: [['hinged', 'Дверь на петлях']],
  container: [['supply', 'Ящик припасов']],
  terminal: [['admin', 'Административный'], ['church', 'Церковный'], ['raider', 'Рейдерский'], ['gen', 'Генераторный'], ['archive_door', 'Шлюзовой'], ['archive_main', 'Главный архив'], ['relay', 'Ретранслятор'], ['mine_board', 'Доска шахты'], ['mine_record', 'Запись шахты'], ['residential_log', 'Журнал жилого сектора'], ['home_order', 'Заказ для дома']],
  device: [['generator', 'Генератор'], ['jobs', 'Доска работ'], ['vending', 'Торговый автомат'], ['medstation', 'Медстанция'], ['intercom', 'Переговорное устройство'], ['breaker_ext', 'Внешний щит'], ['breaker_main', 'Главный рубильник'], ['router', 'Маршрутизатор питания']],
  lift: [['cargo', 'Грузовой подъёмник']],
  trigger: [['message', 'Показать сообщение'], ['terminal', 'Открыть терминал'], ['heal', 'Восстановить здоровье'], ['set_flag', 'Установить флаг уровня'], ['quest_stage', 'Обновить этап квеста'], ['effects', 'Выполнить игровые эффекты']],
}
export const NPC_OPTIONS: Array<[string, string]> = [
  ['bollard', 'Сержант Боллард'], ['crowe', 'Ф. Кроув'], ['talia', 'Талия Рейн'], ['oskar', 'Оскар Дубль'],
  ['mama', 'Мама Шов'], ['nul', 'Брат Нуль'], ['max', 'Макс «Почтальон»'], ['op4', 'ОП-4'], ['kira', 'Кира'],
  ['nails', 'Гвоздь'], ['ivonne', 'Ивонн'], ['tim', 'Рабочий Тим'], ['ruth', 'Старуха Рут'], ['dash', 'Дэш'], ['marta', 'Марта'], ['yan', 'Ян'],
]

export const MODEL_LABELS: Record<EditorModel | string, string> = {
  'vehicle:buggy': 'Багги', barrel: 'Бочка', crate: 'Ящик', pointLight: 'Точечный свет', spotLight: 'Прожектор',
  box: 'Коробка', cylinder: 'Цилиндр', sphere: 'Сфера', workbench: 'Верстак', partsBin: 'Ящик деталей',
  cableTray: 'Кабельный лоток', flue: 'Воздуховод', bench: 'Скамья', civicBench: 'Скамья убежища',
  pallet: 'Поддон', supplyStack: 'Ящики пайков', medicalCabinet: 'Медшкаф', medicalBed: 'Медкровать',
  sink: 'Раковина', radiator: 'Радиатор', utilityBox: 'Электрощит', wallVent: 'Вентрешётка',
  bulkhead: 'Переборка', window: 'Окно', streetLamp: 'Фонарь', planter: 'Кашпо', bin: 'Контейнер',
  marketStall: 'Прилавок', waitingCanopy: 'Навес', tree: 'Дерево', poplar: 'Тополь', downpipe: 'Водосток',
  drainChannel: 'Дренажный канал', roadsideRubble: 'Обломки', 'sign-workshop': 'Табличка мастерской',
  'sign-clinic': 'Табличка клиники', 'sign-admin': 'Табличка администрации', 'sign-market': 'Табличка рынка',
  'sign-bar': 'Табличка бара', 'sign-gate': 'Табличка ворот', 'sign-residential': 'Табличка жилого дома',
}
