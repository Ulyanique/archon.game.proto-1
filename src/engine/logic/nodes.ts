import { createRegistry, type NodeDef, type PinDef } from '../graph/types'

const run: PinDef = { id: 'run', label: '', type: 'exec' }
const then: PinDef = { id: 'then', label: '', type: 'exec' }
const target: PinDef = { id: 'target', label: 'Объект', type: 'object', value: 'self' }
const num = (id: string, label: string, value: number, step = 0.1): PinDef => ({ id, label, type: 'number', value, step })
const text = (id: string, label: string, value: string): PinDef => ({ id, label, type: 'string', value })
const vec = (id: string, label: string, value: [number, number, number]): PinDef => ({ id, label, type: 'vec3', value })
const flag = (id: string, label: string, value: boolean): PinDef => ({ id, label, type: 'boolean', value })
const event = (type: string, label: string, outputs: PinDef[] = [], fields?: NodeDef['fields'], hint?: string): NodeDef => ({ type, label, category: 'События', inputs: [], outputs: [then, ...outputs], ...(fields ? { fields } : {}), ...(hint ? { hint } : {}) })
const action = (type: string, label: string, category: string, inputs: PinDef[], extra: Partial<NodeDef> = {}): NodeDef => ({ type, label, category, inputs: [run, ...inputs], outputs: [then], ...extra })
const pure = (type: string, label: string, category: string, inputs: PinDef[], outputs: PinDef[], extra: Partial<NodeDef> = {}): NodeDef => ({ type, label, category, inputs, outputs, ...extra })

export const LOGIC_NODES: readonly NodeDef[] = [
  event('event.start', 'Старт уровня'),
  event('event.tick', 'Каждый кадр', [{ id: 'dt', label: 'Δ, с', type: 'number' }]),
  event('event.enter', 'Игрок вошёл в зону', [], [{ id: 'radius', label: 'Радиус, м', kind: 'number', value: 2.5, min: 0.2, max: 200, step: 0.1 }], 'Зона вокруг объекта, которому принадлежит граф'),
  event('event.exit', 'Игрок вышел из зоны', [], [{ id: 'radius', label: 'Радиус, м', kind: 'number', value: 2.5, min: 0.2, max: 200, step: 0.1 }]),
  event('event.use', 'Игрок нажал E', [], [{ id: 'prompt', label: 'Подсказка', kind: 'text', value: 'Использовать' }]),
  event('event.timer', 'Таймер', [], [{ id: 'seconds', label: 'Период, с', kind: 'number', value: 2, min: 0.02, max: 3600, step: 0.1 }]),
  event('event.hour', 'Наступил час', [], [{ id: 'hour', label: 'Час', kind: 'number', value: 18, min: 0, max: 24, step: 0.25 }], 'Срабатывает каждый раз, когда часы уровня проходят это время'),
  event('event.custom', 'Сигнал', [], [{ id: 'name', label: 'Имя сигнала', kind: 'text', value: 'signal' }], 'Срабатывает, когда любой граф уровня посылает сигнал с этим именем'),

  { type: 'flow.branch', label: 'Если', category: 'Поток', keywords: 'branch условие if', inputs: [run, flag('condition', 'Условие', true)], outputs: [{ id: 'true', label: 'Да', type: 'exec' }, { id: 'false', label: 'Нет', type: 'exec' }] },
  { type: 'flow.sequence', label: 'По порядку', category: 'Поток', keywords: 'sequence', inputs: [run], outputs: [{ id: 'a', label: '1', type: 'exec' }, { id: 'b', label: '2', type: 'exec' }, { id: 'c', label: '3', type: 'exec' }, { id: 'd', label: '4', type: 'exec' }] },
  action('flow.delay', 'Пауза', 'Поток', [num('seconds', 'Секунды', 1)], { keywords: 'delay ждать' }),
  { type: 'flow.loop', label: 'Повторить', category: 'Поток', keywords: 'for цикл loop', inputs: [run, num('count', 'Раз', 3, 1)], outputs: [{ id: 'body', label: 'Шаг', type: 'exec' }, { id: 'index', label: 'Номер', type: 'number' }, { id: 'then', label: 'Готово', type: 'exec' }] },
  action('flow.once', 'Только один раз', 'Поток', [], { keywords: 'once' }),
  { type: 'flow.toggle', label: 'Переключатель', category: 'Поток', keywords: 'flip flop', inputs: [run], outputs: [{ id: 'a', label: 'A', type: 'exec' }, { id: 'b', label: 'B', type: 'exec' }, { id: 'state', label: 'Состояние A', type: 'boolean' }] },
  action('flow.signal', 'Послать сигнал', 'Поток', [text('name', 'Имя', 'signal')], { keywords: 'event dispatch' }),

  action('var.set', 'Записать переменную', 'Переменные', [text('name', 'Имя', 'счёт'), { id: 'value', label: 'Значение', type: 'any', value: 0 }]),
  pure('var.get', 'Прочитать переменную', 'Переменные', [text('name', 'Имя', 'счёт')], [{ id: 'value', label: 'Значение', type: 'any' }]),
  action('var.add', 'Прибавить к переменной', 'Переменные', [text('name', 'Имя', 'счёт'), num('value', 'Сколько', 1)]),
  action('flag.set', 'Флаг игры: записать', 'Переменные', [text('name', 'Флаг', 'level_flag'), flag('value', 'Значение', true)], { hint: 'Флаги видят квесты, диалоги и двери' }),
  pure('flag.get', 'Флаг игры: прочитать', 'Переменные', [text('name', 'Флаг', 'level_flag')], [{ id: 'value', label: 'Значение', type: 'boolean' }]),

  pure('math.op', 'Вычисление', 'Математика', [num('a', 'A', 0), num('b', 'B', 1)], [{ id: 'value', label: 'Результат', type: 'number' }], { keywords: 'сложить умножить', fields: [{ id: 'op', label: 'Действие', kind: 'select', value: 'add', options: [['add', 'A + B'], ['sub', 'A − B'], ['mul', 'A × B'], ['div', 'A ÷ B'], ['mod', 'Остаток'], ['min', 'Минимум'], ['max', 'Максимум']] }] }),
  pure('math.compare', 'Сравнение', 'Математика', [num('a', 'A', 0), num('b', 'B', 1)], [{ id: 'value', label: 'Верно', type: 'boolean' }], { keywords: 'больше меньше равно', fields: [{ id: 'op', label: 'Условие', kind: 'select', value: 'gte', options: [['gt', 'A > B'], ['gte', 'A ≥ B'], ['lt', 'A < B'], ['lte', 'A ≤ B'], ['eq', 'A = B'], ['ne', 'A ≠ B']] }] }),
  pure('math.logic', 'И / Или / Не', 'Математика', [flag('a', 'A', true), flag('b', 'B', true)], [{ id: 'value', label: 'Верно', type: 'boolean' }], { fields: [{ id: 'op', label: 'Действие', kind: 'select', value: 'and', options: [['and', 'И'], ['or', 'Или'], ['not', 'Не A'], ['xor', 'Одно из двух']] }] }),
  pure('math.random', 'Случайное число', 'Математика', [num('min', 'От', 0), num('max', 'До', 1)], [{ id: 'value', label: 'Число', type: 'number' }]),
  pure('math.wave', 'Волна времени', 'Математика', [num('period', 'Период, с', 2), num('min', 'От', 0), num('max', 'До', 1)], [{ id: 'value', label: 'Число', type: 'number' }], { keywords: 'синус пульсация sine' }),
  pure('math.vector', 'Вектор', 'Математика', [num('x', 'X', 0), num('y', 'Y', 0), num('z', 'Z', 0)], [{ id: 'value', label: 'Вектор', type: 'vec3' }]),
  pure('text.join', 'Склеить текст', 'Математика', [text('a', 'A', ''), { id: 'b', label: 'B', type: 'any', value: '' }], [{ id: 'value', label: 'Текст', type: 'string' }]),

  pure('object.ref', 'Объект уровня', 'Объекты', [], [{ id: 'object', label: 'Объект', type: 'object' }], { keywords: 'ссылка', fields: [{ id: 'object', label: 'Объект', kind: 'object', value: 'self' }] }),
  pure('object.position', 'Где объект', 'Объекты', [target], [{ id: 'value', label: 'Позиция', type: 'vec3' }]),
  action('object.move', 'Сдвинуть объект', 'Объекты', [target, vec('offset', 'На, м', [0, 2, 0]), num('seconds', 'За, с', 1)], { keywords: 'move дверь лифт', hint: 'Смещение от исходного места. Коллизия движется вместе с объектом', fields: [{ id: 'ease', label: 'Плавно', kind: 'boolean', value: true }] }),
  action('object.rotate', 'Повернуть объект', 'Объекты', [target, vec('angle', 'Угол °', [0, 90, 0]), num('seconds', 'За, с', 1)], { keywords: 'rotate', fields: [{ id: 'ease', label: 'Плавно', kind: 'boolean', value: true }] }),
  action('object.visible', 'Показать или скрыть', 'Объекты', [target, flag('visible', 'Видимый', true)], { hint: 'Скрытый объект не участвует в столкновениях' }),
  action('object.light', 'Яркость света', 'Объекты', [target, num('intensity', 'Яркость', 1)], { keywords: 'лампа light', hint: 'Работает для источников света и светящихся материалов' }),
  action('object.color', 'Цвет света', 'Объекты', [target, { id: 'color', label: 'Цвет', type: 'color', value: '#ffcf9a' }]),
  action('object.impulse', 'Толкнуть', 'Объекты', [target, vec('impulse', 'Импульс', [0, 4, 0])], { hint: 'Для объектов с подвижностью «Физика»' }),
  action('object.sound', 'Включить звук объекта', 'Объекты', [target, flag('on', 'Включён', true)]),

  action('player.heal', 'Вылечить', 'Игрок', [num('amount', 'Здоровье', 25, 1)]),
  action('player.damage', 'Ранить', 'Игрок', [num('amount', 'Урон', 10, 1)]),
  action('player.teleport', 'Переместить игрока', 'Игрок', [vec('position', 'Куда', [0, 1, 0])], { keywords: 'teleport' }),
  action('player.give', 'Дать предмет', 'Игрок', [text('item', 'Предмет', 'f_ration'), num('count', 'Сколько', 1, 1)]),
  pure('player.position', 'Где игрок', 'Игрок', [], [{ id: 'value', label: 'Позиция', type: 'vec3' }]),
  pure('player.distance', 'Расстояние до игрока', 'Игрок', [target], [{ id: 'value', label: 'Метры', type: 'number' }]),
  pure('player.has', 'Есть предмет?', 'Игрок', [text('item', 'Предмет', 'f_ration')], [{ id: 'value', label: 'Есть', type: 'boolean' }]),

  action('world.message', 'Сообщение', 'Мир', [text('text', 'Текст', 'Событие')], { keywords: 'print текст hud' }),
  action('world.sound', 'Звук события', 'Мир', [], { fields: [{ id: 'sound', label: 'Звук', kind: 'select', value: 'click', options: [['click', 'Щелчок'], ['door', 'Дверь'], ['ok', 'Подтверждение'], ['bad', 'Отказ'], ['alarm', 'Тревога'], ['term', 'Терминал'], ['pickup', 'Подбор'], ['craft', 'Инструмент']] }] }),
  action('world.time', 'Время суток', 'Мир', [num('hour', 'Час', 18), num('seconds', 'За, с', 4)], { keywords: 'день ночь' }),
  action('world.water', 'Уровень воды', 'Мир', [num('level', 'Уровень, м', 0), num('seconds', 'За, с', 6)], { keywords: 'затопление прилив море', hint: 'Поднимает или опускает воду сцены' }),
  action('world.quest', 'Стадия задания', 'Мир', [text('quest', 'Задание', ''), text('stage', 'Стадия', '')]),
  action('world.score', 'Настроение музыки', 'Мир', [], { fields: [{ id: 'mood', label: 'Настроение', kind: 'select', value: 'wasteland', options: [['wasteland', 'Пустошь'], ['shelter', 'Убежище'], ['ruins', 'Руины'], ['threat', 'Тревога']] }] }),
]
export const LOGIC_REGISTRY = createRegistry(LOGIC_NODES)
