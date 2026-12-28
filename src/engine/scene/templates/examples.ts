import { subdivide } from '../../mesh/operations'
import { mergeMeshes, type PolyMesh } from '../../mesh/poly-mesh'
import { boxMesh, coneMesh, cylinderMesh, planeMesh, stairsMesh, wedgeMesh } from '../../mesh/primitives'
import { DEFAULT_WATER, emptyScene, presetMaterial, terrainHeight, terrainMesh } from '../factory'
import type { SceneDocument, SceneLook } from '../types'
import { logic, sceneBuilder, translate } from './builder'

/** Пример — маленькая рабочая сцена на один-два приёма. Имена приёмов видны в галерее и ищутся. */
export interface SceneExample { id: string; name: string; hint: string; shows: readonly string[]; build(id: string, name: string): SceneDocument }

const start = (id: string, name: string, materials: readonly string[], look: Partial<SceneLook>, hint: string) => {
  const scene = emptyScene(id, name)
  scene.look = { ...scene.look, ...look }
  scene.materials.push(...materials.map(presetMaterial))
  scene.logic = logic({ start: ['event.start', 0, 0], hint: ['world.message', 1, 0, { text: hint }] }, ['start > hint'])
  return { scene, ...sceneBuilder(scene) }
}
const round = (value: number) => Math.round(value * 1e3) / 1e3 || 0

/** Берег полого уходит под воду: дно, отмель и глубина видны сразу. */
function shoreMesh(): PolyMesh {
  const mesh = planeMesh(150, 150, 60, 60)
  return { ...mesh, smooth: 80, v: mesh.v.map(([x, , z]) => { const edge = z + 6 + Math.sin(x * 0.08) * 4 + Math.sin(x * 0.19 + 1) * 1.6; return [round(x), round(edge < 0 ? Math.max(-7, edge * 0.13) : Math.min(3.4, edge * 0.05) + Math.sin(x * 0.11 + z * 0.07) * 0.22 * Math.min(1, edge / 14)), round(z)] }) }
}
const pier = () => mergeMeshes([translate(boxMesh(2, 0.1, 18), [0, 0, 0]), ...[-8, -3, 2, 7].flatMap((z) => [-0.9, 0.9].map((x) => translate({ ...cylinderMesh(0.11, 5.4, 10), smooth: 40 }, [x, -5.3, z])))])

function shore(id: string, name: string) {
  const { put, solid, light, sound, finish } = start(id, name, ['sand', 'planks', 'rust', 'rock', 'lamp'], { time: 18.05, timeSpeed: 0, exposure: 1.15, fog: 0.9, dust: 0.2, storm: 0.15, water: { ...DEFAULT_WATER, level: -0.35, waves: 0.28 } }, 'Берег: нырнуть — Ctrl, всплыть — пробел')
  put('spawn', 'Старт игрока', [0, 1, 14], { kind: 'spawn' })
  solid('shore', 'Берег и дно', 'shore', shoreMesh, [0, 0, 0], 'sand')
  solid('pier', 'Причал', 'pier', pier, [0, 0.55, -10], 'planks')
  solid('post', 'Фонарный столб', 'post', () => ({ ...cylinderMesh(0.06, 2.6, 10), smooth: 40 }), [0.85, 0.65, -18.4], 'rust')
  solid('lantern-body', 'Плафон', 'lantern-body', () => boxMesh(0.24, 0.3, 0.24), [0.85, 3.25, -18.4], 'lamp', { body: 'none' })
  light('lantern', 'Фонарь', [0.85, 3.1, -18.4], { color: '#ffb765', intensity: 30, range: 16, flicker: 0.08 })
  for (const [i, [x, z, size]] of ([[-9, -4, 2.2], [-12, -9, 3], [11, -7, 2.4], [15, -2, 1.7], [-6, -16, 1.6]] as const).entries())
    solid(`rock-${i + 1}`, `Камень ${i + 1}`, 'stone', () => ({ ...subdivide(subdivide(boxMesh(1, 0.8, 1), true), true), smooth: 50 }), [x, -1, z], 'rock', { rotation: [0, i * 71, i * 9], scale: [size, size, size * 0.8] })
  sound('surf', 'Прибой', [0, 0, -8], { type: 'wind', volume: 0.6, radius: 40 })
  return finish()
}

function codeDoor(id: string, name: string) {
  const { put, solid, light, wall, finish } = start(id, name, ['concrete', 'painted-metal', 'plaster', 'glass', 'lamp'], { time: 21, sun: 0.4, ambient: 0.8, dust: 0.3 }, 'Нажмите три кнопки, дверь откроется')
  put('spawn', 'Старт игрока', [0, 0, 6], { kind: 'spawn' })
  solid('floor', 'Пол', 'floor', () => boxMesh(20, 0.2, 20), [0, -0.2, 0], 'concrete')
  wall('wall', 'Стена', [-5, 0, 0], 0, 10, [{ kind: 'door', x: 4.4, y: 0, width: 1.2, height: 2.2 }], 'plaster', 3)
  // Дверь не знает о кнопках: она слышит сигнал. Кнопки не знают о двери: они прибавляют к общей переменной.
  solid('door', 'Дверь', 'door', () => boxMesh(1.24, 2.2, 0.08), [0, 0, -0.1], 'painted-metal', { logic: logic(
    { hear: ['event.custom', 0, 0, { name: 'pressed' }], count: ['var.get', 0, 1.2, { name: 'pressed' }], enough: ['math.compare', 1, 1.2, { b: 3 }], gate: ['flow.branch', 1, 0], once: ['flow.once', 2, 0], open: ['object.move', 3, 0, { offset: [0, 2.15, 0], seconds: 2.4 }], say: ['world.message', 4, 0, { text: 'Замок открыт' }], beep: ['world.sound', 2, 1.4, { sound: 'click' }] },
    ['hear > gate', 'count.value > enough.a', 'enough.value > gate.condition', 'gate.true > once', 'once > open', 'open > say', 'gate.false > beep'],
  ) })
  for (const [i, [x, y, z]] of ([[-3.4, 1.2, 0.3], [2.6, 1.2, 0.3], [3.8, 1.2, 0.3]] as const).entries()) {
    solid(`button-${i + 1}`, `Кнопка ${i + 1}`, 'button', () => boxMesh(0.24, 0.24, 0.1), [x, y, z], 'painted-metal', { logic: logic(
      { use: ['event.use', 0, 0, { prompt: `Кнопка ${i + 1}` }], once: ['flow.once', 1, 0], add: ['var.add', 2, 0, { name: 'pressed', value: 1 }], light: ['object.color', 3, 0, { color: '#7dff9a' }], lamp: ['object.ref', 2, 1.2, { object: `button-lamp-${i + 1}` }], send: ['flow.signal', 4, 0, { name: 'pressed' }] },
      ['use > once', 'once > add', 'add > light', 'lamp.object > light.target', 'light > send'],
    ) })
    light(`button-lamp-${i + 1}`, `Огонёк ${i + 1}`, [x, y + 0.35, z + 0.25], { color: '#ff5a4a', intensity: 1.6, range: 3, shadow: false })
  }
  light('lamp', 'Лампа', [0, 2.8, 3], { intensity: 14, range: 12 })
  return finish()
}

function flood(id: string, name: string) {
  const { put, solid, light, wall, finish } = start(id, name, ['concrete', 'brick', 'rust', 'tread', 'glass', 'painted-metal'], { time: 23, sun: 0.2, ambient: 0.7, fog: 1.4, dust: 0.1, storm: 0, water: { ...DEFAULT_WATER, level: -0.4, waves: 0.03, clarity: 2.4, shallow: '#5c7a5e', deep: '#16302a' } }, 'Красный вентиль пускает воду. Успейте подняться')
  put('spawn', 'Старт игрока', [0, 0, 3], { kind: 'spawn' })
  solid('floor', 'Пол', 'floor', () => boxMesh(10.4, 0.2, 10.4), [0, -0.2, 0], 'concrete')
  for (const [key, title, x, z, yaw] of [['north', 'Стена север', -5, -5, 0], ['south', 'Стена юг', -5, 5, 0], ['west', 'Стена запад', -5, 5, 90], ['east', 'Стена восток', 5, 5, 90]] as const) wall(`wall-${key}`, title, [x, 0, z], yaw, 10, [], 'brick', 5)
  solid('stairs', 'Лестница', 'stairs', () => stairsMesh(1.6, 3, 4.6, 14), [-3.9, 0, 0], 'tread')
  solid('balcony', 'Площадка', 'balcony', () => boxMesh(9.8, 0.16, 2.6), [0, 2.84, -3.6], 'tread')
  solid('valve', 'Вентиль', 'valve', () => boxMesh(0.5, 0.5, 0.16), [3, 1, 4.7], 'rust', { logic: logic(
    { use: ['event.use', 0, 0, { prompt: 'Открыть вентиль' }], once: ['flow.once', 1, 0], alarm: ['world.sound', 2, 0, { sound: 'alarm' }], rise: ['world.water', 3, 0, { level: 2.6, seconds: 40 }], threat: ['world.score', 4, 0, { mood: 'threat' }], red: ['object.color', 3, 1.3, { color: '#ff3b2a' }], lamp: ['object.ref', 2, 1.6, { object: 'lamp' }], wait: ['flow.delay', 4, 1.3, { seconds: 44 }], drain: ['world.water', 5, 1.3, { level: -0.4, seconds: 14 }], calm: ['world.message', 6, 1.3, { text: 'Насосы включились, вода уходит' }] },
    ['use > once', 'once > alarm', 'alarm > rise', 'rise > threat', 'threat > red', 'lamp.object > red.target', 'red > wait', 'wait > drain', 'drain > calm'],
  ) })
  light('lamp', 'Лампа', [0, 4.6, 0], { color: '#ffe0b0', intensity: 60, range: 16, flicker: 0.1 })
  return finish()
}

function dayCycle(id: string, name: string) {
  const { put, solid, light, sound, finish } = start(id, name, ['sand', 'concrete', 'rust', 'rock', 'planks'], { time: 16.8, timeSpeed: 9, dust: 0.6, storm: 0.1 }, 'Сутки идут за три минуты, фонари включаются сами')
  put('spawn', 'Старт игрока', [0, 0, 10], { kind: 'spawn' })
  solid('terrain', 'Рельеф', 'terrain', () => terrainMesh(160, 56, 8, 16), [0, 0, 0], 'sand')
  solid('road', 'Дорога', 'road', () => boxMesh(4, 0.1, 26), [0, -0.06, 0], 'concrete')
  for (const [i, z] of [-9, -3, 3, 9].entries()) {
    const x = i % 2 ? 2.6 : -2.6
    solid(`post-${i + 1}`, `Столб ${i + 1}`, 'post', () => ({ ...cylinderMesh(0.07, 3.6, 10), smooth: 40 }), [x, 0, z], 'rust')
    // Каждый фонарь сам слушает часы уровня: их можно сдвигать и копировать без проводов.
    solid(`shade-${i + 1}`, `Плафон ${i + 1}`, 'shade', () => ({ ...coneMesh(0.26, 0.05, 0.2, 14), smooth: 40 }), [x, 3.55, z], 'rust', { body: 'none' })
    light(`lamp-${i + 1}`, `Фонарь ${i + 1}`, [x, 3.5, z], { color: '#ffc27a', intensity: 0, range: 13, flicker: 0.05 }, { logic: logic(
      { on: ['event.hour', 0, 0, { hour: 18.25 }], glow: ['object.light', 1, 0, { intensity: 22 }], off: ['event.hour', 0, 1.2, { hour: 6.25 }], dark: ['object.light', 1, 1.2, { intensity: 0 }] },
      ['on > glow', 'off > dark'],
    ) })
  }
  for (const [i, [x, z]] of ([[-14, -8], [13, -14], [18, 7], [-19, 12]] as const).entries()) solid(`rock-${i + 1}`, `Скала ${i + 1}`, 'stone', () => ({ ...subdivide(subdivide(boxMesh(2, 1.6, 1.8), true), true), smooth: 50 }), [x, terrainHeight(x, z, 8, 16) - 0.3, z], 'rock', { rotation: [0, i * 63, 6], scale: [1.6, 1.4, 1.5] })
  sound('night', 'Ветер', [0, 2, 0], { type: 'wind', volume: 0.4, radius: 40 })
  return finish()
}

function physics(id: string, name: string) {
  const { put, solid, light, actor, finish } = start(id, name, ['concrete', 'planks', 'painted-metal', 'tread', 'corrugated'], { time: 11, dust: 0.4 }, 'Пульт подбрасывает ящики. Бочку можно взорвать выстрелом')
  put('spawn', 'Старт игрока', [0, 0, 9], { kind: 'spawn' })
  solid('floor', 'Площадка', 'floor', () => boxMesh(36, 0.2, 36), [0, -0.2, 0], 'concrete')
  solid('ramp', 'Рампа', 'ramp', () => wedgeMesh(4, 1.8, 5), [-7, 0, -2], 'tread')
  let n = 0
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5 - y; x++) solid(`crate-${++n}`, `Ящик ${n}`, 'crate', () => boxMesh(0.7, 0.7, 0.7), [round((x - (4 - y) / 2) * 0.76), round(0.36 + y * 0.72), -5], 'planks', { body: 'dynamic', mass: 9 })
  const crates = Array.from({ length: 5 }, (_, i) => i + 1)
  solid('console', 'Пульт', 'console', () => boxMesh(0.7, 1, 0.4), [3, 0, 2], 'painted-metal', { logic: logic(
    { use: ['event.use', 0, 0, { prompt: 'Подбросить ящики' }], ...Object.fromEntries(crates.flatMap((i) => [[`ref-${i}`, ['object.ref', i, 1.4, { object: `crate-${i}` }]], [`kick-${i}`, ['object.impulse', i, 0, { impulse: [(i - 3) * 12, 70, 8] }]]])) },
    ['use > kick-1', ...crates.slice(1).map((i) => `kick-${i - 1} > kick-${i}`), ...crates.map((i) => `ref-${i}.object > kick-${i}.target`)],
  ) })
  for (const [i, [x, z]] of ([[6, -6], [7.2, -5.2], [6.6, -7.4]] as const).entries()) actor(`barrel-${i + 1}`, `Бочка ${i + 1}`, [x, 0, z], { kind: 'prop', id: 'barrel' })
  solid('screen', 'Щит', 'screen', () => boxMesh(4, 2, 0.05), [8, 0, -9], 'corrugated')
  light('lamp', 'Лампа', [0, 4, 0], { intensity: 10, range: 14 })
  return finish()
}

function patrolLight(id: string, name: string) {
  const { put, solid, light, wall, finish } = start(id, name, ['concrete', 'brick', 'rust', 'painted-metal', 'glass'], { time: 1, sun: 0.35, ambient: 0.55, fog: 1.6, dust: 0.4 }, 'Дойдите до зелёного огня, не попав под прожектор')
  put('spawn', 'Старт игрока', [0, 0, 15], { kind: 'spawn' })
  solid('floor', 'Двор', 'floor', () => boxMesh(26, 0.2, 40), [0, -0.2, 0], 'concrete')
  for (const [i, [x, z, length]] of ([[-6, 9, 4], [2, 5, 5], [-8, 0, 5], [1, -5, 4], [-5, -10, 5]] as const).entries()) wall(`cover-${i + 1}`, `Укрытие ${i + 1}`, [x, 0, z], 0, length, [], 'brick', 1.7)
  // Прожектор и опасная зона ходят вместе: зона — дочерний объект невидимой тележки.
  put('cart', 'Тележка прожектора', [0, 0, 7], { logic: logic(
    { tick: ['event.timer', 0, 0, { seconds: 7 }], turn: ['flow.toggle', 1, 0], far: ['object.move', 2, 0, { offset: [0, 0, -18], seconds: 6.4 }], near: ['object.move', 2, 1.4, { offset: [0, 0, 0], seconds: 6.4 }] },
    ['tick > turn', 'turn.a > far', 'turn.b > near'],
  ) })
  light('beam', 'Прожектор', [0, 9, 0], { type: 'spot', color: '#eef4ff', intensity: 420, range: 22, angle: 34 }, { parent: 'cart' })
  put('watch', 'Зона прожектора', [0, 0.9, 0], { parent: 'cart', logic: logic(
    { enter: ['event.enter', 0, 0, { radius: 2.6 }], alarm: ['world.sound', 1, 0, { sound: 'alarm' }], say: ['world.message', 2, 0, { text: 'Замечен. Возврат к началу' }], back: ['player.teleport', 3, 0, { position: [0, 0, 15] }] },
    ['enter > alarm', 'alarm > say', 'say > back'],
  ) })
  light('goal-light', 'Зелёный огонь', [0, 1.6, -17], { color: '#7dff9a', intensity: 9, range: 8, shadow: false })
  put('goal', 'Финиш', [0, 0.9, -17], { logic: logic({ enter: ['event.enter', 0, 0, { radius: 1.8 }], once: ['flow.once', 1, 0], say: ['world.message', 2, 0, { text: 'Прошли незамеченным' }], ok: ['world.sound', 3, 0, { sound: 'ok' }] }, ['enter > once', 'once > say', 'say > ok']) })
  return finish()
}

export const SCENE_EXAMPLES: readonly SceneExample[] = [
  { id: 'shore', name: 'Берег', hint: 'Вода с волнами, пологое дно, причал и фонарь на закате', shows: ['вода', 'плавание', 'рельеф', 'закат'], build: shore },
  { id: 'code-door', name: 'Дверь на три кнопки', hint: 'Кнопки и дверь связаны сигналом и общей переменной', shows: ['сигналы', 'переменные', 'условие', 'дверь'], build: codeDoor },
  { id: 'flood', name: 'Затопление', hint: 'Вентиль поднимает воду, через минуту её откачивают', shows: ['уровень воды', 'паузы', 'тревога', 'лестница'], build: flood },
  { id: 'day-cycle', name: 'Сутки за три минуты', hint: 'Ход времени и фонари, которые включаются в сумерках', shows: ['время суток', 'событие по часам', 'свет'], build: dayCycle },
  { id: 'physics', name: 'Физика', hint: 'Пирамида ящиков, импульс с пульта, взрывные бочки', shows: ['физика', 'импульс', 'взрыв', 'рампа'], build: physics },
  { id: 'patrol-light', name: 'Прожектор', hint: 'Подвижный луч и зона, которая ходит вместе с ним', shows: ['движение группы', 'зоны', 'телепорт', 'прожектор'], build: patrolLight },
]
