import type { Graph, GraphValue } from '../../graph/types'
import { buildGraph } from '../../material-graph/presets'
import { fbm3 } from '../../mesh/noise'
import { subdivide } from '../../mesh/operations'
import { mergeMeshes, type Point, type PolyMesh } from '../../mesh/poly-mesh'
import { boxMesh, cylinderMesh } from '../../mesh/primitives'
import { addToScene, baseObject, emptyScene, presetMaterial, terrainHeight, terrainMesh } from '../factory'
import type { ActorShape, LightShape, SceneDocument, SceneObject, SoundShape, Vec3, WallOpening } from '../types'

const HEIGHT = 9, FLAT = 22
const place = (x: number, z: number, y = 0): Vec3 => [x, terrainHeight(x, z, HEIGHT, FLAT) + y, z]

type Step = readonly [type: string, x: number, y: number, values?: Record<string, GraphValue>]
/** Граф логики: узлы по именам и провода «узел.выход > узел.вход». Для исполнения имена пинов можно опустить. */
function logic(nodes: Record<string, Step>, wires: readonly string[]): Graph {
  return {
    version: 1,
    nodes: Object.entries(nodes).map(([id, [type, x, y, values]]) => ({ id, type, x: 40 + x * 270, y: 40 + y * 170, ...(values ? { values } : {}) })),
    links: wires.map((wire, index) => { const [[from, out = 'then'], [to, input = 'run']] = wire.split('>').map((side) => side.trim().split('.')); return { id: `l${index + 1}`, from, out, to, in: input } }),
  }
}
const translate = (mesh: PolyMesh, by: Point): PolyMesh => ({ ...mesh, v: mesh.v.map((point) => [point[0] + by[0], point[1] + by[1], point[2] + by[2]]) })
const rounded = (mesh: PolyMesh): PolyMesh => ({ ...mesh, v: mesh.v.map((point) => point.map((value) => Math.round(value * 1e3) / 1e3 || 0) as Point) })

function boulder(): PolyMesh {
  const ball = subdivide(subdivide(subdivide(boxMesh(1.7, 1.2, 1.5), true), true), true)
  return rounded({ ...ball, v: ball.v.map((point) => { const value = 1 + fbm3(point[0] * 1.5, point[1] * 1.9, point[2] * 1.5, 4, 5, true) * 0.42 - 0.12; return [point[0] * value, Math.max(-0.3, point[1] * value - 0.12), point[2] * value] }), smooth: 48 })
}
const table = () => mergeMeshes([translate(boxMesh(1.6, 0.05, 0.8), [0, 0.72, 0]), ...[[-0.72, -0.32], [0.72, -0.32], [0.72, 0.32], [-0.72, 0.32]].map(([x, z]) => translate(boxMesh(0.06, 0.72, 0.06), [x, 0, z]))])
const deck = () => mergeMeshes([boxMesh(3.2, 0.12, 3.2), ...[[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]].map(([x, z]) => translate(boxMesh(0.16, 4.2, 0.16), [x, -4.2, z])), ...[0.55, 1].flatMap((y) => [translate(boxMesh(3.2, 0.05, 0.05), [0, y, -1.55]), translate(boxMesh(0.05, 0.05, 3.2), [-1.55, y, 0]), translate(boxMesh(3.2, 0.05, 0.05), [0, y, 1.55])]), ...[[-1.55, -1.55], [1.55, -1.55], [-1.55, 1.55], [1.55, 1.55]].map(([x, z]) => translate(boxMesh(0.06, 1.05, 0.06), [x, 0.1, z]))])

/** Готовый пример: показывает стены, материалы, свет, звук, физику и логику в одной небольшой сцене. */
export function outpostScene(id: string, name: string): SceneDocument {
  const scene = emptyScene(id, name)
  scene.look = { ...scene.look, time: 17.35, timeSpeed: 0.6, exposure: 1.12, fog: 1.15, dust: 0.8, storm: 0.08 }
  scene.sound = { mood: 'wasteland', music: 0.75, wind: 0.6, room: 0.25 }
  scene.materials.push(...['sand', 'concrete', 'plaster', 'planks', 'painted-metal', 'glass', 'corrugated', 'rust', 'tread', 'brick', 'rock', 'lamp'].map(presetMaterial))
  scene.materials.push({ id: 'embers', name: 'Угли', graph: buildGraph({
    heat: ['pattern.noise', 0, 0, { scale: 6, detail: 5, roughness: 0.6 }],
    tone: ['color.ramp', 1, 0, { value: ['heat', 'value'], low: '#0d0a09', mid: '#7a1d06', high: '#ffb04a', pivot: 0.55 }],
    out: ['output.surface', 2, 0, { color: '#1a1412', roughness: 0.95, height: ['heat', 'value'], emission: ['tone', 'color'], power: 5, tile: 0.8, depth: 3 }],
  }) })

  const meshes: Record<string, PolyMesh> = {}
  const put = (key: string, title: string, position: Vec3, extra: Partial<SceneObject> = {}) => addToScene(scene, { ...baseObject(key, title, 'group', position), ...extra })
  /** Одинаковые предметы делят одну сетку: в игре они рисуются одним вызовом. */
  const solid = (key: string, title: string, mesh: string, build: () => PolyMesh, position: Vec3, slot: string, extra: Partial<SceneObject> = {}) => { meshes[mesh] ??= build(); put(key, title, position, { kind: 'mesh', mesh, slots: [slot], body: 'static', ...extra }) }
  const light = (key: string, title: string, position: Vec3, shape: Partial<LightShape>, extra: Partial<SceneObject> = {}) => put(key, title, position, { kind: 'light', light: { type: 'point', color: '#ffcf96', intensity: 12, range: 12, angle: 60, shadow: true, flicker: 0, ...shape }, ...extra })
  const sound = (key: string, title: string, position: Vec3, shape: Pick<SoundShape, 'type' | 'volume' | 'radius'>, parent?: string) => put(key, title, position, { kind: 'sound', sound: { ...shape, enabled: true }, ...(parent ? { parent } : {}) })
  const actor = (key: string, title: string, position: Vec3, shape: ActorShape, yaw = 0) => put(key, title, position, { kind: 'actor', actor: shape, rotation: [0, yaw, 0] })
  const wall = (key: string, title: string, position: Vec3, yaw: number, length: number, openings: Omit<WallOpening, 'id'>[] = [], slot = 'plaster', height = 2.8, parent: string | null = 'house') => put(key, title, position, { kind: 'wall', rotation: [0, yaw, 0], wall: { length, height, thickness: 0.2, openings: openings.map((item, index) => ({ ...item, id: `opening-${index + 1}` })) }, slots: [slot, 'painted-metal', 'glass'], body: 'static', ...(parent ? { parent } : {}) })

  put('spawn', 'Старт игрока', [3, 0, 14], { kind: 'spawn', rotation: [0, 14, 0] })
  solid('terrain', 'Рельеф', 'terrain', () => terrainMesh(180, 72, HEIGHT, FLAT), [0, 0, 0], 'sand')
  solid('yard', 'Площадка', 'yard', () => boxMesh(17, 0.3, 15), [0, -0.24, 0], 'concrete')

  put('house', 'Дом', [0, 0.06, -4])
  const inside = { parent: 'house' }
  solid('floor', 'Пол', 'floor', () => boxMesh(8.2, 0.08, 6.2), [0, -0.05, 0], 'planks', inside)
  solid('ceiling', 'Потолок', 'ceiling', () => boxMesh(8.8, 0.18, 6.8), [0, 2.8, 0], 'concrete', inside)
  solid('roof', 'Навес', 'roof', () => boxMesh(9.4, 0.06, 7.8), [0, 3.12, 0.3], 'corrugated', { ...inside, rotation: [4, 0, 0] })
  wall('wall-north', 'Стена север', [-4.1, 0, -3], 0, 8.2, [{ kind: 'window', x: 2.9, y: 0.9, width: 2.2, height: 1.3 }])
  wall('wall-south', 'Стена юг', [-4.1, 0, 3], 0, 8.2, [{ kind: 'door', x: 3.5, y: 0, width: 1.1, height: 2.15 }, { kind: 'window', x: 5.7, y: 0.95, width: 1.5, height: 1.15 }])
  wall('wall-west', 'Стена запад', [-4, 0, 2.9], 90, 5.8, [{ kind: 'window', x: 2, y: 0.95, width: 1.6, height: 1.15 }])
  wall('wall-east', 'Стена восток', [4, 0, 2.9], 90, 5.8)
  solid('door', 'Раздвижная дверь', 'door', () => boxMesh(1.16, 2.12, 0.06), [-0.05, 0.02, 3.16], 'painted-metal', { ...inside, logic: logic(
    { use: ['event.use', 0, 0, { prompt: 'Дверь' }], turn: ['flow.toggle', 1, 0], open: ['object.move', 2, 0, { offset: [-1.2, 0, 0], seconds: 0.9 }], shut: ['object.move', 2, 1.4, { offset: [0, 0, 0], seconds: 0.9 }], a: ['world.sound', 3, 0, { sound: 'door' }], b: ['world.sound', 3, 1.4, { sound: 'door' }] },
    ['use > turn', 'turn.a > open', 'turn.b > shut', 'open > a', 'shut > b'],
  ) })
  solid('lamp-body', 'Плафон', 'lamp-body', () => boxMesh(0.9, 0.05, 0.18), [0, 2.74, 0], 'lamp', { ...inside, body: 'none' })
  light('lamp', 'Лампа', [0, 2.6, 0], { intensity: 16, range: 11, flicker: 0.06 }, { ...inside, logic: logic(
    { hear: ['event.custom', 0, 0, { name: 'power' }], turn: ['flow.toggle', 1, 0], off: ['object.light', 2, 0, { intensity: 0 }], on: ['object.light', 2, 1.2, { intensity: 16 }] },
    ['hear > turn', 'turn.a > off', 'turn.b > on'],
  ) })
  solid('table', 'Стол', 'table', table, [-2.6, 0.03, -2.2], 'planks', inside)
  sound('radio', 'Радио', [-2.6, 0.95, -2.2], { type: 'radio', volume: 0.35, radius: 7 }, 'house')
  actor('supplies', 'Припасы', [3.2, 0.09, -6.2], { kind: 'container', id: 'locker' }, 180)
  actor('resident', 'Почтальон', [-1.6, 0.09, -4.4], { kind: 'npc', id: 'max' }, 160)

  put('generator', 'Генератор', [6.4, 0.06, -3.2])
  solid('generator-body', 'Корпус', 'generator-body', () => boxMesh(1.5, 0.95, 0.8), [0, 0.12, 0], 'painted-metal', { parent: 'generator', logic: logic({ use: ['event.use', 0, 0, { prompt: 'Рубильник генератора' }], send: ['flow.signal', 1, 0, { name: 'power' }], click: ['world.sound', 2, 0, { sound: 'click' }] }, ['use > send', 'send > click']) })
  solid('generator-base', 'Рама', 'generator-base', () => boxMesh(1.7, 0.12, 1), [0, 0, 0], 'rust', { parent: 'generator' })
  solid('generator-pipe', 'Выхлоп', 'generator-pipe', () => ({ ...cylinderMesh(0.06, 0.9, 12), smooth: 40 }), [0.5, 1.07, 0], 'rust', { parent: 'generator' })
  sound('generator-sound', 'Гул генератора', [0, 0.6, 0], { type: 'generator', volume: 0.45, radius: 16 }, 'generator')

  put('fire', 'Костёр', [4.6, 0.06, 5])
  for (let i = 0; i < 9; i++) { const angle = (i / 9) * Math.PI * 2; solid(`fire-stone-${i + 1}`, `Камень ${i + 1}`, 'boulder', boulder, [Math.round(Math.cos(angle) * 620) / 1e3, 0.04, Math.round(Math.sin(angle) * 620) / 1e3], 'rock', { parent: 'fire', rotation: [0, i * 67, 0], scale: [0.16, 0.18, 0.16] }) }
  for (let i = 0; i < 3; i++) solid(`fire-log-${i + 1}`, `Полено ${i + 1}`, 'log', () => ({ ...cylinderMesh(0.07, 0.95, 10), smooth: 40 }), [0, 0.12 + i * 0.05, 0], 'planks', { parent: 'fire', rotation: [0, i * 62, 82], body: 'none' })
  solid('fire-embers', 'Угли', 'boulder', boulder, [0, 0.05, 0], 'embers', { parent: 'fire', scale: [0.42, 0.18, 0.42], body: 'none' })
  light('fire-light', 'Свет костра', [0, 0.75, 0], { color: '#ff8a3d', intensity: 22, range: 13, flicker: 0.42 }, { parent: 'fire' })
  sound('fire-sound', 'Треск костра', [0, 0.4, 0], { type: 'fire', volume: 0.7, radius: 14 }, 'fire')

  put('tower', 'Вышка', [-9.5, 0.06, 6])
  solid('tower-deck', 'Площадка вышки', 'deck', deck, [0, 4.2, 0], 'rust', { parent: 'tower' })
  solid('lift', 'Лифт', 'lift', () => boxMesh(1.5, 0.12, 1.5), [2.4, 0.02, 0], 'tread', { parent: 'tower', logic: logic(
    { use: ['event.use', 0, 0, { prompt: 'Лифт' }], turn: ['flow.toggle', 1, 0], up: ['object.move', 2, 0, { offset: [0, 4.18, 0], seconds: 3.2 }], down: ['object.move', 2, 1.4, { offset: [0, 0, 0], seconds: 3.2 }] },
    ['use > turn', 'turn.a > up', 'turn.b > down'],
  ) })
  light('searchlight', 'Прожектор', [0, 6.2, 0], { type: 'spot', color: '#fff0d2', intensity: 260, range: 46, angle: 34 }, { parent: 'tower', rotation: [62, 40, 0], logic: logic(
    { tick: ['event.timer', 0, 0, { seconds: 7 }], turn: ['flow.toggle', 1, 0], left: ['object.rotate', 2, 0, { angle: [0, 70, 0], seconds: 6.5 }], right: ['object.rotate', 2, 1.4, { angle: [0, -60, 0], seconds: 6.5 }] },
    ['tick > turn', 'turn.a > left', 'turn.b > right'],
  ) })

  put('ruin', 'Руины', [12, 0, -9], { rotation: [0, -24, 0] })
  wall('ruin-long', 'Кирпичная стена', [-4, -0.3, 0], 0, 8, [{ kind: 'hole', x: 1.2, y: 1.2, width: 1.3, height: 1.5 }, { kind: 'hole', x: 4.4, y: 0.3, width: 1.5, height: 2.4 }], 'brick', 3.4, 'ruin')
  wall('ruin-side', 'Обломок стены', [-3.9, -0.3, -0.1], 90, 3.6, [{ kind: 'hole', x: 2.4, y: 1.5, width: 1.2, height: 1.9 }], 'brick', 3.4, 'ruin')

  for (const [i, [x, z, yaw]] of ([[-8.8, -6, 90], [-8.8, -3.4, 88], [-8.6, -0.8, 94], [2.4, -8.4, 3], [5, -8.6, -2]] as const).entries()) solid(`fence-${i + 1}`, `Забор ${i + 1}`, 'fence', () => boxMesh(2.5, 1.9, 0.04), [x, 0, z], 'corrugated', { rotation: [i % 2 ? 4 : -3, yaw, 0] })
  for (const [i, [x, y, z, yaw]] of ([[6.6, 0.07, 1.2, 12], [7.4, 0.07, 1.4, -8], [6.95, 0.69, 1.3, 20], [1.9, 0.07, 1.1, 35]] as const).entries()) solid(`crate-${i + 1}`, `Ящик ${i + 1}`, 'crate', () => boxMesh(0.62, 0.62, 0.62), [x, y, z], 'planks', { rotation: [0, yaw, 0], body: 'dynamic', mass: 14 })
  actor('barrel', 'Бочка с топливом', [-6.6, 0.06, 2.2], { kind: 'prop', id: 'barrel' })
  for (const [i, [x, z, size]] of ([[17, 6, 2.2], [20, 9, 1.4], [-18, -7, 2.6], [-21, -4, 1.5], [9, -22, 2.4], [-7, -25, 3.1], [25, -14, 2.8], [-26, 14, 2.4], [14, 24, 1.9], [-12, 21, 1.6], [31, 3, 3.4], [-4, 33, 2.7]] as const).entries())
    solid(`rock-${i + 1}`, `Скала ${i + 1}`, 'boulder', boulder, place(x, z, -0.1 * size), 'rock', { rotation: [i * 7 - 30, i * 53, 0], scale: [size, size * (0.8 + (i % 3) * 0.25), size] })

  actor('swarm-1', 'Роевик', place(-3, -34), { kind: 'enemy', id: 'swarm' })
  actor('swarm-2', 'Роевик', place(4, -38), { kind: 'enemy', id: 'swarm' })
  put('danger', 'Опасная зона', place(0, -34), { logic: logic(
    { enter: ['event.enter', 0, 0, { radius: 15 }], leave: ['event.exit', 0, 1.4, { radius: 15 }], once: ['flow.once', 2, 0], warn: ['world.message', 3, 0, { text: 'Здесь кто-то охотится' }], threat: ['world.score', 1, 0, { mood: 'threat' }], calm: ['world.score', 1, 1.4, { mood: 'wasteland' }] },
    ['enter > threat', 'threat > once', 'once > warn', 'leave > calm'],
  ) })
  scene.logic = logic({ start: ['event.start', 0, 0], hint: ['world.message', 1, 0, { text: 'Застава. Дверь, лифт и рубильник генератора открываются клавишей действия' }] }, ['start > hint'])
  scene.meshes = meshes
  return scene
}
