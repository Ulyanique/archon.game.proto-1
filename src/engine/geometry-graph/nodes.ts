import { createRegistry, type NodeDef, type PinDef } from '../graph/types'

const mesh: PinDef = { id: 'mesh', label: 'Сетка', type: 'mesh', required: true }
const out: PinDef = { id: 'mesh', label: 'Сетка', type: 'mesh' }
const num = (id: string, label: string, value: number, min = 0, max = 100, step = 0.05): PinDef => ({ id, label, type: 'number', value, min, max, step })
const int = (id: string, label: string, value: number, min: number, max: number) => num(id, label, value, min, max, 1)
const vec = (id: string, label: string, value: [number, number, number]): PinDef => ({ id, label, type: 'vec3', value })
const shape = (type: string, label: string, inputs: PinDef[], keywords = ''): NodeDef => ({ type, label, category: 'Формы', keywords, inputs, outputs: [out] })
const edit = (type: string, label: string, inputs: PinDef[], extra: Partial<NodeDef> = {}): NodeDef => ({ type, label, category: 'Изменение', inputs: [mesh, ...inputs], outputs: [out], ...extra })
const axis = { id: 'axis', label: 'Ось', kind: 'select', value: 'x', options: [['x', 'X'], ['y', 'Y'], ['z', 'Z']] } as const

export const GEOMETRY_NODES: readonly NodeDef[] = [
  shape('shape.box', 'Куб', [num('width', 'Ширина', 1), num('height', 'Высота', 1), num('depth', 'Глубина', 1)], 'коробка блок box'),
  shape('shape.plane', 'Плоскость', [num('width', 'Ширина', 4), num('depth', 'Глубина', 4), int('sx', 'Деления X', 8, 1, 128), int('sz', 'Деления Z', 8, 1, 128)], 'сетка plane'),
  shape('shape.cylinder', 'Цилиндр', [num('radius', 'Радиус', 0.5), num('height', 'Высота', 1), int('segments', 'Сегменты', 24, 3, 128)], 'колонна труба'),
  shape('shape.cone', 'Конус', [num('radius', 'Радиус низа', 0.5), num('top', 'Радиус верха', 0), num('height', 'Высота', 1), int('segments', 'Сегменты', 24, 3, 128)]),
  shape('shape.sphere', 'Сфера', [num('radius', 'Радиус', 0.5), int('segments', 'Сегменты', 24, 4, 96), int('rings', 'Кольца', 12, 2, 64)], 'шар камень'),
  shape('shape.torus', 'Тор', [num('radius', 'Радиус', 0.6), num('tube', 'Толщина', 0.16), int('segments', 'Сегменты', 28, 3, 96), int('sides', 'Стороны', 12, 3, 48)], 'кольцо'),
  shape('shape.tube', 'Труба', [num('radius', 'Радиус', 0.5), num('thickness', 'Стенка', 0.05), num('height', 'Длина', 1), int('segments', 'Сегменты', 24, 3, 96)]),
  shape('shape.stairs', 'Лестница', [num('width', 'Ширина', 1.2), num('height', 'Подъём', 2.7), num('depth', 'Марш', 4), int('steps', 'Ступени', 15, 1, 80)], 'ступени'),
  shape('shape.arch', 'Арка', [num('width', 'Ширина', 2.4), num('height', 'Высота', 3), num('depth', 'Толщина', 0.4), num('opening', 'Проём', 1.4), num('spring', 'Высота пят', 1.6), int('segments', 'Сегменты', 12, 3, 48)], 'проём'),
  edit('edit.transform', 'Преобразование', [vec('move', 'Сдвиг', [0, 0, 0]), vec('rotate', 'Поворот °', [0, 0, 0]), vec('scale', 'Масштаб', [1, 1, 1])], { keywords: 'сдвиг поворот масштаб transform' }),
  edit('edit.bevel', 'Фаска', [num('amount', 'Размер', 0.02, 0, 2, 0.005), num('angle', 'От угла °', 30, 0, 180, 1)], { keywords: 'bevel скругление кромка' }),
  edit('edit.subdivide', 'Сглаживание сетки', [int('levels', 'Уровни', 1, 0, 4)], { keywords: 'subdivide catmull', fields: [{ id: 'smooth', label: 'Скруглять', kind: 'boolean', value: true }] }),
  edit('edit.noise', 'Смещение шумом', [num('amount', 'Сила', 0.15, -10, 10, 0.01), num('scale', 'Частота', 1.2, 0.01, 40, 0.05), int('octaves', 'Октавы', 4, 1, 8), int('seed', 'Вариант', 1, 0, 9999)], { keywords: 'displace скала рельеф noise', fields: [{ id: 'ridged', label: 'Гребни', kind: 'boolean', value: false }, { id: 'mode', label: 'Направление', kind: 'select', value: 'normal', options: [['normal', 'По нормали'], ['up', 'Вверх']] }] }),
  edit('edit.taper', 'Сужение', [num('amount', 'К верху', 0.5, 0, 4)], { keywords: 'taper' }),
  edit('edit.twist', 'Скручивание', [num('angle', 'Угол °', 45, -1440, 1440, 1)], { keywords: 'twist' }),
  edit('edit.bend', 'Изгиб', [num('angle', 'Угол °', 60, -360, 360, 1)], { keywords: 'bend дуга' }),
  edit('edit.smooth', 'Затенение', [num('angle', 'Угол °', 40, 0, 180, 1)], { keywords: 'гладко нормали shade' }),
  edit('edit.material', 'Слот материала', [int('slot', 'Слот', 1, 0, 31)], { keywords: 'материал' }),
  { type: 'array.linear', label: 'Массив', category: 'Повторение', keywords: 'array ряд', inputs: [mesh, int('count', 'Количество', 4, 1, 256), vec('offset', 'Шаг', [1.2, 0, 0])], outputs: [out] },
  { type: 'array.radial', label: 'По кругу', category: 'Повторение', keywords: 'array круг', inputs: [mesh, int('count', 'Количество', 8, 1, 256), num('radius', 'Радиус', 2, -100, 100), num('sweep', 'Сектор °', 360, -360, 360, 1)], outputs: [out] },
  { type: 'array.mirror', label: 'Зеркало', category: 'Повторение', keywords: 'mirror симметрия', inputs: [mesh], outputs: [out], fields: [axis, { id: 'keep', label: 'Сохранить исходник', kind: 'boolean', value: true }] },
  { type: 'combine.join', label: 'Объединить', category: 'Сочетание', keywords: 'join merge', inputs: [{ ...mesh, id: 'a', label: 'A' }, { ...mesh, id: 'b', label: 'B', required: false }, { ...mesh, id: 'c', label: 'C', required: false }, { ...mesh, id: 'd', label: 'D', required: false }], outputs: [out] },
  { type: 'combine.boolean', label: 'Булева операция', category: 'Сочетание', keywords: 'boolean вычитание вырез', inputs: [{ ...mesh, id: 'a', label: 'A' }, { ...mesh, id: 'b', label: 'B' }], outputs: [out], fields: [{ id: 'mode', label: 'Режим', kind: 'select', value: 'subtract', options: [['subtract', 'A − B'], ['union', 'A + B'], ['intersect', 'A ∩ B']] }] },
  { type: 'value.number', label: 'Число', category: 'Значения', inputs: [], outputs: [{ id: 'value', label: 'Число', type: 'number' }], fields: [{ id: 'value', label: 'Значение', kind: 'number', value: 1, step: 0.05 }] },
  { type: 'value.vector', label: 'Вектор', category: 'Значения', inputs: [num('x', 'X', 0, -1000, 1000), num('y', 'Y', 0, -1000, 1000), num('z', 'Z', 0, -1000, 1000)], outputs: [{ id: 'value', label: 'Вектор', type: 'vec3' }] },
  { type: 'value.math', label: 'Вычисление', category: 'Значения', keywords: 'math сложение умножение', inputs: [num('a', 'A', 1, -1e4, 1e4), num('b', 'B', 1, -1e4, 1e4)], outputs: [{ id: 'value', label: 'Результат', type: 'number' }], fields: [{ id: 'op', label: 'Действие', kind: 'select', value: 'add', options: [['add', 'A + B'], ['sub', 'A − B'], ['mul', 'A × B'], ['div', 'A ÷ B'], ['min', 'Минимум'], ['max', 'Максимум']] }] },
  { type: 'output.mesh', label: 'Модель', category: 'Выход', sink: true, inputs: [mesh], outputs: [] },
]
export const GEOMETRY_REGISTRY = createRegistry(GEOMETRY_NODES)
