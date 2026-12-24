import { createRegistry, type NodeDef, type PinDef } from '../graph/types'

const uv: PinDef = { id: 'uv', label: 'Координаты', type: 'uv' }
const num = (id: string, label: string, value: number, min = 0, max = 1, step = 0.01): PinDef => ({ id, label, type: 'number', value, min, max, step })
const int = (id: string, label: string, value: number, min = 1, max = 64): PinDef => num(id, label, value, min, max, 1)
const color = (id: string, label: string, value: string): PinDef => ({ id, label, type: 'color', value })
const value: PinDef = { id: 'value', label: 'Значение', type: 'number' }
const pattern = (type: string, label: string, keywords: string, inputs: PinDef[], outputs: PinDef[] = [value], fields?: NodeDef['fields']): NodeDef => ({
  type, label, category: 'Узоры', keywords, inputs: [uv, ...inputs], outputs, ...(fields ? { fields } : {}),
})
const seed = num('seed', 'Вариант', 0, 0, 999, 1)

export const MATERIAL_NODES: readonly NodeDef[] = [
  pattern('pattern.noise', 'Шум', 'noise perlin облака', [int('scale', 'Частота', 6, 1, 128), num('detail', 'Детализация', 5, 1, 8, 1), num('roughness', 'Зернистость', 0.5), seed]),
  pattern('pattern.cells', 'Ячейки', 'voronoi камни клетки', [int('scale', 'Частота', 8, 1, 96), num('jitter', 'Беспорядок', 1), seed], [{ id: 'distance', label: 'Расстояние', type: 'number' }, { id: 'edge', label: 'Край', type: 'number' }, { id: 'id', label: 'Случайное', type: 'number' }]),
  pattern('pattern.cracks', 'Трещины', 'cracks разломы', [int('scale', 'Частота', 5, 1, 48), num('width', 'Ширина', 0.05, 0.001, 0.5, 0.002), num('breakup', 'Разрывы', 0.5), seed]),
  pattern('pattern.brick', 'Кладка и плитка', 'brick кирпич плитка кафель блок', [int('columns', 'Столбцы', 4), int('rows', 'Ряды', 12), num('gap', 'Шов', 0.06, 0, 0.5, 0.005), num('bevel', 'Скос кромки', 0.08, 0.001, 0.5, 0.005), num('shift', 'Смещение рядов', 0.5)], [{ id: 'mask', label: 'Плитка', type: 'number' }, { id: 'height', label: 'Высота', type: 'number' }, { id: 'id', label: 'Случайное', type: 'number' }]),
  pattern('pattern.planks', 'Доски', 'planks дерево wood', [int('count', 'Количество', 8), num('gap', 'Щель', 0.04, 0, 0.5, 0.005), num('knots', 'Извилистость', 0.35), seed], [{ id: 'mask', label: 'Доска', type: 'number' }, { id: 'grain', label: 'Волокно', type: 'number' }, { id: 'id', label: 'Случайное', type: 'number' }]),
  pattern('pattern.wave', 'Волны и рёбра', 'wave полосы гофра профлист', [int('count', 'Количество', 16, 1, 128)], [value], [{ id: 'shape', label: 'Профиль', kind: 'select', value: 'sine', options: [['sine', 'Волна'], ['trapezoid', 'Профлист'], ['saw', 'Пила'], ['line', 'Линии']] }, { id: 'direction', label: 'Направление', kind: 'select', value: 'x', options: [['x', 'Вдоль X'], ['y', 'Вдоль Y']] }]),
  pattern('pattern.spots', 'Пятна', 'spots ржавчина сколы грязь маска', [int('scale', 'Частота', 5, 1, 64), num('coverage', 'Покрытие', 0.4), num('softness', 'Мягкость', 0.12, 0.001, 1), seed]),
  pattern('pattern.scratches', 'Царапины', 'scratches потёртости', [int('density', 'Плотность', 14, 1, 64), num('amount', 'Количество', 0.35), seed]),
  pattern('pattern.rivets', 'Заклёпки', 'rivets болты точки', [int('columns', 'Столбцы', 8), int('rows', 'Ряды', 2), num('size', 'Размер', 0.12, 0.01, 0.5)]),
  pattern('pattern.tread', 'Рифление', 'diamond plate чечевица сталь', [int('scale', 'Частота', 10, 1, 48)]),

  { type: 'coord.transform', label: 'Повтор и сдвиг', category: 'Координаты', keywords: 'uv tile', inputs: [uv, int('x', 'Повтор X', 1, 1, 32), int('y', 'Повтор Y', 1, 1, 32), num('dx', 'Сдвиг X', 0, -1, 1), num('dy', 'Сдвиг Y', 0, -1, 1)], outputs: [{ id: 'uv', label: 'Координаты', type: 'uv' }], fields: [{ id: 'turn', label: 'Повернуть на 90°', kind: 'boolean', value: false }] },
  { type: 'coord.warp', label: 'Искажение', category: 'Координаты', keywords: 'warp distort', inputs: [uv, int('scale', 'Частота', 4, 1, 48), num('amount', 'Сила', 0.04, 0, 0.5, 0.005)], outputs: [{ id: 'uv', label: 'Координаты', type: 'uv' }] },

  { type: 'value.number', label: 'Число', category: 'Значения', keywords: 'константа', inputs: [], outputs: [value], fields: [{ id: 'number', label: 'Значение', kind: 'number', value: 0.5, step: 0.01 }] },
  { type: 'value.color', label: 'Цвет', category: 'Значения', inputs: [], outputs: [{ id: 'color', label: 'Цвет', type: 'color' }], fields: [{ id: 'color', label: 'Цвет', kind: 'color', value: '#8a8578' }] },
  { type: 'math.op', label: 'Вычисление', category: 'Математика', keywords: 'math сложить умножить', inputs: [num('a', 'A', 0.5, -10, 10), num('b', 'B', 0.5, -10, 10)], outputs: [value], fields: [{ id: 'op', label: 'Действие', kind: 'select', value: 'mul', options: [['add', 'A + B'], ['sub', 'A − B'], ['mul', 'A × B'], ['min', 'Минимум'], ['max', 'Максимум'], ['pow', 'A в степени B'], ['screen', 'Осветление']] }] },
  { type: 'math.range', label: 'Диапазон', category: 'Математика', keywords: 'remap contrast уровни', inputs: [num('value', 'Значение', 0.5), num('from0', 'Вход от', 0, -2, 2), num('from1', 'Вход до', 1, -2, 2), num('to0', 'Выход от', 0, -2, 2), num('to1', 'Выход до', 1, -2, 2)], outputs: [value], fields: [{ id: 'smooth', label: 'Плавно', kind: 'boolean', value: false }] },
  { type: 'math.invert', label: 'Инверсия', category: 'Математика', inputs: [num('value', 'Значение', 0.5)], outputs: [value] },
  { type: 'math.mix', label: 'Смешать числа', category: 'Математика', keywords: 'lerp', inputs: [num('a', 'A', 0, -10, 10), num('b', 'B', 1, -10, 10), num('mask', 'Маска', 0.5)], outputs: [value] },

  { type: 'color.mix', label: 'Смешать цвета', category: 'Цвет', keywords: 'blend маска', inputs: [color('a', 'A', '#6d675c'), color('b', 'B', '#c2b8a3'), num('mask', 'Маска', 0.5)], outputs: [{ id: 'color', label: 'Цвет', type: 'color' }], fields: [{ id: 'mode', label: 'Режим', kind: 'select', value: 'mix', options: [['mix', 'Обычный'], ['multiply', 'Умножение'], ['overlay', 'Перекрытие'], ['add', 'Сложение']] }] },
  { type: 'color.ramp', label: 'Градиент', category: 'Цвет', keywords: 'ramp палитра', inputs: [num('value', 'Значение', 0.5), color('low', 'Тёмный', '#3d3932'), color('mid', 'Средний', '#7a7366'), color('high', 'Светлый', '#b5ab98'), num('pivot', 'Середина', 0.5, 0.01, 0.99)], outputs: [{ id: 'color', label: 'Цвет', type: 'color' }] },
  { type: 'color.adjust', label: 'Коррекция', category: 'Цвет', keywords: 'hue saturation яркость контраст', inputs: [color('color', 'Цвет', '#8a8578'), num('hue', 'Тон', 0, -1, 1), num('saturation', 'Насыщенность', 1, 0, 3), num('brightness', 'Яркость', 1, 0, 3), num('contrast', 'Контраст', 1, 0, 3)], outputs: [{ id: 'color', label: 'Цвет', type: 'color' }] },

  {
    type: 'output.surface', label: 'Поверхность', category: 'Выход', sink: true, outputs: [],
    inputs: [color('color', 'Цвет', '#8a8578'), num('roughness', 'Шероховатость', 0.8), num('metalness', 'Металл', 0), num('height', 'Высота', 0.5), num('occlusion', 'Затенение', 1), color('emission', 'Свечение', '#000000'), num('power', 'Яркость свечения', 1, 0, 50, 0.1), num('opacity', 'Непрозрачность', 1)],
    fields: [
      { id: 'tile', label: 'Размер плитки, м', kind: 'number', value: 2, min: 0.1, max: 64, step: 0.1 },
      { id: 'depth', label: 'Глубина рельефа, мм', kind: 'number', value: 6, min: 0, max: 400, step: 0.5 },
      { id: 'projection', label: 'Проекция', kind: 'select', value: 'box', options: [['box', 'По граням'], ['triplanar', 'Плавная'], ['uv', 'UV модели']] },
      { id: 'space', label: 'Привязка', kind: 'select', value: 'object', options: [['object', 'К объекту'], ['world', 'К миру']] },
      { id: 'variation', label: 'Разнообразие', kind: 'number', value: 0.12, min: 0, max: 1, step: 0.01 },
      { id: 'dust', label: 'Пыль сверху', kind: 'number', value: 0, min: 0, max: 1, step: 0.01 },
      { id: 'dustColor', label: 'Цвет пыли', kind: 'color', value: '#a89878' },
      { id: 'sides', label: 'Двусторонний', kind: 'boolean', value: false },
    ],
  },
]
export const MATERIAL_REGISTRY = createRegistry(MATERIAL_NODES)
