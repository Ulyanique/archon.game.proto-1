import type { Graph, GraphLink, GraphNode, GraphValue } from '../graph/types'
import { MATERIAL_REGISTRY } from './nodes'

type Input = GraphValue | readonly [node: string, pin: string]
type Spec = readonly [type: string, column: number, row: number, inputs?: Record<string, Input>]

const isWire = (value: Input): value is readonly [string, string] => Array.isArray(value) && typeof value[0] === 'string'

/** Узлы одного столбца встают друг под другом по своей высоте и не перекрываются. */
function stack(nodes: GraphNode[]) {
  const bottom = new Map<number, number>()
  for (const node of [...nodes].sort((a, b) => a.y - b.y)) {
    const definition = MATERIAL_REGISTRY.get(node.type), rows = definition ? definition.inputs.length + definition.outputs.length + (definition.fields?.length ?? 0) : 4
    node.y = Math.max(bottom.get(node.x) ?? 40, Math.min(node.y, (bottom.get(node.x) ?? 40) + 60))
    bottom.set(node.x, node.y + 32 + rows * 24 + 24)
  }
}

/** Компактная запись графа: имена узлов, позиции в сетке и подключения. */
export function buildGraph(spec: Record<string, Spec>): Graph {
  const nodes: GraphNode[] = []
  const links: GraphLink[] = []
  for (const [id, [type, column, row, inputs]] of Object.entries(spec)) {
    const values: Record<string, GraphValue> = {}
    for (const [pin, value] of Object.entries(inputs ?? {})) {
      if (isWire(value)) links.push({ id: `l${links.length + 1}`, from: value[0], out: value[1], to: id, in: pin })
      else values[pin] = value as GraphValue
    }
    nodes.push({ id, type, x: 40 + column * 250, y: 40 + row * 190, ...(Object.keys(values).length ? { values } : {}) })
  }
  stack(nodes)
  return { version: 1, nodes, links }
}

export interface MaterialPreset { id: string; name: string; tags: string; graph: Graph }
const preset = (id: string, name: string, tags: string, spec: Record<string, Spec>): MaterialPreset => ({ id, name, tags, graph: buildGraph(spec) })

/** Базовая библиотека. Размеры плиток и глубина рельефа заданы в реальных единицах. */
export const MATERIAL_PRESETS: readonly MaterialPreset[] = [
  preset('concrete', 'Бетон монолитный', 'стена пол бункер', {
    base: ['pattern.noise', 0, 0, { scale: 4, detail: 7, roughness: 0.55 }],
    pores: ['pattern.spots', 0, 1, { scale: 40, coverage: 0.16, softness: 0.03, seed: 3 }],
    cracks: ['pattern.cracks', 0, 2, { scale: 2, width: 0.009, breakup: 0.86, seed: 5 }],
    stain: ['pattern.spots', 0, 3, { scale: 3, coverage: 0.36, softness: 0.3, seed: 9 }],
    tone: ['color.ramp', 1, 0, { value: ['base', 'value'], low: '#6f6b64', mid: '#918c82', high: '#aca698', pivot: 0.5 }],
    dirt: ['color.mix', 2, 0, { a: ['tone', 'color'], b: '#5d564b', mask: ['stainSoft', 'value'], mode: 'mix' }],
    stainSoft: ['math.op', 1, 3, { a: ['stain', 'value'], b: 0.42, op: 'mul' }],
    pits: ['math.op', 1, 1, { a: ['pores', 'value'], b: ['cracks', 'value'], op: 'max' }],
    dark: ['color.mix', 3, 0, { a: ['dirt', 'color'], b: '#3a3630', mask: ['pits', 'value'], mode: 'mix' }],
    level: ['math.range', 2, 1, { value: ['base', 'value'], to0: 0.55, to1: 0.85 }],
    height: ['math.op', 3, 1, { a: ['level', 'value'], b: ['pitDepth', 'value'], op: 'sub' }],
    pitDepth: ['math.op', 2, 2, { a: ['pits', 'value'], b: 0.45, op: 'mul' }],
    rough: ['math.range', 3, 2, { value: ['base', 'value'], to0: 0.93, to1: 0.74 }],
    out: ['output.surface', 4, 0, { color: ['dark', 'color'], roughness: ['rough', 'value'], height: ['height', 'value'], tile: 4.7, depth: 4, space: 'world', variation: 0.22, dust: 0.15 }],
  }),
  preset('plaster', 'Штукатурка облупленная', 'стена краска старая', {
    base: ['pattern.noise', 0, 0, { scale: 5, detail: 6 }],
    chips: ['pattern.spots', 0, 1, { scale: 4, coverage: 0.4, softness: 0.02, seed: 2 }],
    under: ['pattern.noise', 0, 2, { scale: 22, detail: 4, seed: 6 }],
    paint: ['color.ramp', 1, 0, { value: ['base', 'value'], low: '#6f7f74', mid: '#8b9a8c', high: '#a3ae9d' }],
    lime: ['color.ramp', 1, 2, { value: ['under', 'value'], low: '#8d8371', mid: '#aea391', high: '#c6bca8' }],
    mix: ['color.mix', 2, 0, { a: ['paint', 'color'], b: ['lime', 'color'], mask: ['chips', 'value'] }],
    relief: ['math.op', 2, 1, { a: ['underLow', 'value'], b: ['chipDepth', 'value'], op: 'sub' }],
    underLow: ['math.range', 1, 3, { value: ['under', 'value'], to0: 0.75, to1: 0.95 }],
    chipDepth: ['math.op', 1, 1, { a: ['chips', 'value'], b: 0.35, op: 'mul' }],
    rough: ['math.mix', 3, 1, { a: 0.62, b: 0.95, mask: ['chips', 'value'] }],
    out: ['output.surface', 4, 0, { color: ['mix', 'color'], roughness: ['rough', 'value'], height: ['relief', 'value'], tile: 2.4, depth: 4, space: 'world', variation: 0.12 }],
  }),
  preset('brick', 'Кирпичная кладка', 'стена красный дом', {
    warp: ['coord.warp', 0, 0, { scale: 12, amount: 0.004 }],
    brick: ['pattern.brick', 1, 0, { uv: ['warp', 'uv'], columns: 4, rows: 14, gap: 0.13, bevel: 0.1, shift: 0.5 }],
    noise: ['pattern.noise', 0, 1, { scale: 14, detail: 6, roughness: 0.6 }],
    soot: ['pattern.spots', 0, 2, { scale: 3, coverage: 0.35, softness: 0.35, seed: 8 }],
    vary: ['math.mix', 2, 1, { a: ['brick', 'id'], b: ['noise', 'value'], mask: 0.45 }],
    face: ['color.ramp', 3, 1, { value: ['vary', 'value'], low: '#5c2f22', mid: '#8a4a33', high: '#a9694a' }],
    joint: ['color.mix', 4, 0, { a: '#8f8676', b: ['face', 'color'], mask: ['brick', 'mask'] }],
    dirt: ['color.mix', 5, 0, { a: ['joint', 'color'], b: '#4d453c', mask: ['sootSoft', 'value'], mode: 'multiply' }],
    sootSoft: ['math.op', 2, 2, { a: ['soot', 'value'], b: 0.55, op: 'mul' }],
    rough: ['math.range', 3, 2, { value: ['noise', 'value'], to0: 0.78, to1: 0.96 }],
    grain: ['math.op', 3, 3, { a: ['noise', 'value'], b: 0.22, op: 'mul' }],
    height: ['math.op', 4, 2, { a: ['raised', 'value'], b: ['grain', 'value'], op: 'add' }],
    raised: ['math.op', 3, 4, { a: ['brick', 'height'], b: 0.75, op: 'mul' }],
    out: ['output.surface', 6, 0, { color: ['dirt', 'color'], roughness: ['rough', 'value'], height: ['height', 'value'], tile: 1.05, depth: 9, space: 'world', variation: 0.18 }],
  }),
  preset('tiles', 'Керамическая плитка', 'пол санузел лаборатория', {
    tile: ['pattern.brick', 0, 0, { columns: 8, rows: 8, gap: 0.05, bevel: 0.05, shift: 0 }],
    wear: ['pattern.spots', 0, 1, { scale: 5, coverage: 0.34, softness: 0.2 }],
    cracks: ['pattern.cracks', 0, 2, { scale: 4, width: 0.012, breakup: 0.72 }],
    tone: ['color.ramp', 1, 0, { value: ['tile', 'id'], low: '#a7ada4', mid: '#bcc2b8', high: '#cdd1c6' }],
    grout: ['color.mix', 2, 0, { a: '#4b473f', b: ['tone', 'color'], mask: ['tile', 'mask'] }],
    crack: ['color.mix', 3, 0, { a: ['grout', 'color'], b: '#2f2c27', mask: ['cracks', 'value'] }],
    rough: ['math.mix', 2, 1, { a: 0.16, b: 0.62, mask: ['wear', 'value'] }],
    roughAll: ['math.mix', 3, 1, { a: 0.95, b: ['rough', 'value'], mask: ['tile', 'mask'] }],
    height: ['math.op', 3, 2, { a: ['tile', 'height'], b: ['cracks', 'value'], op: 'sub' }],
    out: ['output.surface', 4, 0, { color: ['crack', 'color'], roughness: ['roughAll', 'value'], height: ['height', 'value'], tile: 1.2, depth: 2.5, space: 'world', variation: 0.08 }],
  }),
  preset('painted-metal', 'Крашеная сталь', 'металл дверь техника', {
    noise: ['pattern.noise', 0, 0, { scale: 6, detail: 5 }],
    chips: ['pattern.spots', 0, 1, { scale: 9, coverage: 0.3, softness: 0.025, seed: 4 }],
    scratch: ['pattern.scratches', 0, 2, { density: 9, amount: 0.22 }],
    worn: ['math.op', 1, 1, { a: ['chips', 'value'], b: ['scratch', 'value'], op: 'max' }],
    paint: ['color.ramp', 1, 0, { value: ['noise', 'value'], low: '#3d4c44', mid: '#52645a', high: '#66796d' }],
    rust: ['color.ramp', 1, 2, { value: ['noise', 'value'], low: '#4a2a1a', mid: '#7a4526', high: '#9b6338' }],
    mix: ['color.mix', 2, 0, { a: ['paint', 'color'], b: ['rust', 'color'], mask: ['worn', 'value'] }],
    rough: ['math.mix', 2, 1, { a: 0.42, b: 0.86, mask: ['worn', 'value'] }],
    metal: ['math.mix', 2, 2, { a: 0.0, b: 0.45, mask: ['scratch', 'value'] }],
    height: ['math.range', 2, 3, { value: ['worn', 'value'], to0: 0.8, to1: 0.45 }],
    out: ['output.surface', 3, 0, { color: ['mix', 'color'], roughness: ['rough', 'value'], metalness: ['metal', 'value'], height: ['height', 'value'], tile: 1.6, depth: 1.2, variation: 0.1, dust: 0.1 }],
  }),
  preset('rust', 'Ржавое железо', 'металл старый', {
    noise: ['pattern.noise', 0, 0, { scale: 7, detail: 8, roughness: 0.64 }],
    flakes: ['pattern.cells', 0, 1, { scale: 22, jitter: 1 }],
    bare: ['pattern.spots', 0, 2, { scale: 5, coverage: 0.28, softness: 0.08, seed: 7 }],
    tone: ['color.ramp', 1, 0, { value: ['noise', 'value'], low: '#33190f', mid: '#6e3a1f', high: '#a4683a', pivot: 0.48 }],
    steel: ['color.mix', 2, 0, { a: ['tone', 'color'], b: '#5e5c59', mask: ['bare', 'value'] }],
    rough: ['math.mix', 2, 1, { a: 0.92, b: 0.48, mask: ['bare', 'value'] }],
    metal: ['math.mix', 2, 2, { a: 0.08, b: 0.85, mask: ['bare', 'value'] }],
    height: ['math.mix', 2, 3, { a: ['noise', 'value'], b: ['flakes', 'distance'], mask: 0.35 }],
    out: ['output.surface', 3, 0, { color: ['steel', 'color'], roughness: ['rough', 'value'], metalness: ['metal', 'value'], height: ['height', 'value'], tile: 1.4, depth: 3, variation: 0.2 }],
  }),
  preset('corrugated', 'Профлист', 'металл крыша забор гофра', {
    wave: ['pattern.wave', 0, 0, { count: 8, shape: 'trapezoid' }],
    noise: ['pattern.noise', 0, 1, { scale: 5, detail: 6 }],
    rust: ['pattern.spots', 0, 2, { scale: 4, coverage: 0.42, softness: 0.12, seed: 5 }],
    zinc: ['color.ramp', 1, 1, { value: ['noise', 'value'], low: '#6c7070', mid: '#868a89', high: '#9fa3a0' }],
    mix: ['color.mix', 2, 0, { a: ['zinc', 'color'], b: '#6f3f24', mask: ['rust', 'value'] }],
    rough: ['math.mix', 2, 1, { a: 0.46, b: 0.9, mask: ['rust', 'value'] }],
    metal: ['math.mix', 2, 2, { a: 0.8, b: 0.15, mask: ['rust', 'value'] }],
    out: ['output.surface', 3, 0, { color: ['mix', 'color'], roughness: ['rough', 'value'], metalness: ['metal', 'value'], height: ['wave', 'value'], tile: 1.6, depth: 28, variation: 0.12 }],
  }),
  preset('tread', 'Рифлёная сталь', 'пол металл помост', {
    tread: ['pattern.tread', 0, 0, { scale: 14 }],
    noise: ['pattern.noise', 0, 1, { scale: 8, detail: 5 }],
    tone: ['color.ramp', 1, 1, { value: ['noise', 'value'], low: '#4a4b4a', mid: '#6a6b69', high: '#878783' }],
    bright: ['color.mix', 2, 0, { a: ['tone', 'color'], b: '#a3a29d', mask: ['tread', 'value'] }],
    rough: ['math.mix', 2, 1, { a: 0.72, b: 0.34, mask: ['tread', 'value'] }],
    out: ['output.surface', 3, 0, { color: ['bright', 'color'], roughness: ['rough', 'value'], metalness: 0.82, height: ['tread', 'value'], tile: 0.8, depth: 3, variation: 0.1, dust: 0.25 }],
  }),
  preset('planks', 'Доски', 'дерево пол мебель', {
    turn: ['coord.transform', 0, 0, { turn: true }],
    planks: ['pattern.planks', 1, 0, { uv: ['turn', 'uv'], count: 9, gap: 0.05, knots: 0.45 }],
    noise: ['pattern.noise', 0, 1, { scale: 5, detail: 4 }],
    vary: ['math.mix', 2, 0, { a: ['planks', 'grain'], b: ['planks', 'id'], mask: 0.45 }],
    wood: ['color.ramp', 3, 0, { value: ['vary', 'value'], low: '#3e2c1d', mid: '#66492f', high: '#8c6a47' }],
    gap: ['color.mix', 4, 0, { a: '#16110c', b: ['wood', 'color'], mask: ['planks', 'mask'] }],
    rough: ['math.range', 3, 1, { value: ['noise', 'value'], to0: 0.58, to1: 0.88 }],
    fine: ['math.range', 3, 2, { value: ['planks', 'grain'], to0: 0.72, to1: 0.9 }],
    height: ['math.op', 4, 2, { a: ['fine', 'value'], b: ['planks', 'mask'], op: 'mul' }],
    out: ['output.surface', 5, 0, { color: ['gap', 'color'], roughness: ['rough', 'value'], height: ['height', 'value'], tile: 1.3, depth: 4, variation: 0.15 }],
  }),
  preset('sand', 'Песок с рябью', 'земля пустыня дюна', {
    warp: ['coord.warp', 0, 0, { scale: 5, amount: 0.12 }],
    ripple: ['pattern.wave', 1, 0, { uv: ['warp', 'uv'], count: 22, direction: 'y', shape: 'sine' }],
    noise: ['pattern.noise', 0, 1, { scale: 4, detail: 7, roughness: 0.55 }],
    grain: ['pattern.noise', 0, 2, { scale: 96, detail: 2, seed: 4 }],
    height: ['math.mix', 2, 0, { a: ['noise', 'value'], b: ['ripple', 'value'], mask: 0.34 }],
    tone: ['color.ramp', 2, 1, { value: ['noise', 'value'], low: '#8f7450', mid: '#b2946a', high: '#cdb188' }],
    speck: ['color.mix', 3, 1, { a: ['tone', 'color'], b: '#7b6547', mask: ['grainLow', 'value'] }],
    grainLow: ['math.range', 2, 2, { value: ['grain', 'value'], from0: 0.45, from1: 0.9, to0: 0, to1: 0.6 }],
    out: ['output.surface', 4, 0, { color: ['speck', 'color'], roughness: 0.96, height: ['height', 'value'], tile: 6, depth: 42, projection: 'triplanar', space: 'world', variation: 0.3 }],
  }),
  preset('dry-soil', 'Растрескавшийся грунт', 'земля глина пустошь', {
    cells: ['pattern.cells', 1, 0, { uv: ['warp', 'uv'], scale: 9, jitter: 0.95 }],
    warp: ['coord.warp', 0, 0, { scale: 8, amount: 0.05 }],
    noise: ['pattern.noise', 0, 1, { scale: 6, detail: 7, roughness: 0.58 }],
    plate: ['math.range', 2, 0, { value: ['cells', 'edge'], from0: 0.01, from1: 0.09, smooth: true }],
    vary: ['math.mix', 2, 1, { a: ['noise', 'value'], b: ['cells', 'id'], mask: 0.3 }],
    tone: ['color.ramp', 3, 1, { value: ['vary', 'value'], low: '#6a5239', mid: '#8d7150', high: '#ab8f69' }],
    crack: ['color.mix', 4, 0, { a: '#33261a', b: ['tone', 'color'], mask: ['plate', 'value'] }],
    height: ['math.mix', 3, 0, { a: ['noise', 'value'], b: ['plate', 'value'], mask: 0.72 }],
    out: ['output.surface', 5, 0, { color: ['crack', 'color'], roughness: 0.95, height: ['height', 'value'], tile: 3.6, depth: 30, projection: 'triplanar', space: 'world', variation: 0.28 }],
  }),
  preset('rock', 'Скальная порода', 'камень скала гора', {
    warp: ['coord.warp', 0, 0, { scale: 3, amount: 0.22 }],
    strata: ['pattern.noise', 1, 0, { uv: ['warp', 'uv'], scale: 5, detail: 8, roughness: 0.62 }],
    cracks: ['pattern.cracks', 1, 1, { scale: 5, width: 0.09, breakup: 0.42 }],
    cells: ['pattern.cells', 1, 2, { uv: ['warp', 'uv'], scale: 7 }],
    tone: ['color.ramp', 2, 0, { value: ['strata', 'value'], low: '#4b4036', mid: '#7b6a57', high: '#a28f76' }],
    dark: ['color.mix', 3, 0, { a: ['tone', 'color'], b: '#2c251f', mask: ['cracks', 'value'] }],
    mass: ['math.mix', 2, 2, { a: ['strata', 'value'], b: ['cells', 'edge'], mask: 0.3 }],
    cut: ['math.op', 2, 1, { a: ['cracks', 'value'], b: 0.4, op: 'mul' }],
    height: ['math.op', 3, 1, { a: ['mass', 'value'], b: ['cut', 'value'], op: 'sub' }],
    out: ['output.surface', 4, 0, { color: ['dark', 'color'], roughness: 0.93, height: ['height', 'value'], tile: 5, depth: 130, projection: 'triplanar', space: 'world', variation: 0.3, dust: 0.35, dustColor: '#a08763' }],
  }),
  preset('asphalt', 'Асфальт', 'дорога земля', {
    stones: ['pattern.cells', 0, 0, { scale: 72, jitter: 1 }],
    noise: ['pattern.noise', 0, 1, { scale: 4, detail: 6 }],
    cracks: ['pattern.cracks', 0, 2, { scale: 4, width: 0.035, breakup: 0.5 }],
    vary: ['math.mix', 1, 0, { a: ['noise', 'value'], b: ['stones', 'id'], mask: 0.5 }],
    tone: ['color.ramp', 2, 0, { value: ['vary', 'value'], low: '#2b2a29', mid: '#434140', high: '#64615c' }],
    dark: ['color.mix', 3, 0, { a: ['tone', 'color'], b: '#171513', mask: ['cracks', 'value'] }],
    bump: ['math.range', 1, 1, { value: ['stones', 'distance'], to0: 0.9, to1: 0.6 }],
    height: ['math.op', 2, 1, { a: ['bump', 'value'], b: ['cracks', 'value'], op: 'sub' }],
    out: ['output.surface', 4, 0, { color: ['dark', 'color'], roughness: 0.92, height: ['height', 'value'], tile: 2.4, depth: 7, projection: 'triplanar', space: 'world', variation: 0.22, dust: 0.45 }],
  }),
  preset('rubber', 'Резина', 'чёрный мягкий', {
    noise: ['pattern.noise', 0, 0, { scale: 40, detail: 3 }],
    tone: ['color.ramp', 1, 0, { value: ['noise', 'value'], low: '#141415', mid: '#1f1f20', high: '#2c2c2d' }],
    out: ['output.surface', 2, 0, { color: ['tone', 'color'], roughness: 0.9, height: ['noise', 'value'], tile: 0.6, depth: 0.6, dust: 0.2 }],
  }),
  preset('glass', 'Стекло', 'прозрачный окно', {
    dirt: ['pattern.spots', 0, 0, { scale: 3, coverage: 0.4, softness: 0.4 }],
    haze: ['math.range', 1, 0, { value: ['dirt', 'value'], to0: 0.14, to1: 0.42 }],
    rough: ['math.range', 1, 1, { value: ['dirt', 'value'], to0: 0.04, to1: 0.4 }],
    out: ['output.surface', 2, 0, { color: '#a9bdb8', roughness: ['rough', 'value'], metalness: 0, opacity: ['haze', 'value'], tile: 2, depth: 0, variation: 0, sides: true }],
  }),
  preset('lamp', 'Светящаяся панель', 'лампа неон экран свет', {
    grid: ['pattern.brick', 0, 0, { columns: 1, rows: 1, gap: 0.06, bevel: 0.05, shift: 0 }],
    glow: ['color.mix', 1, 0, { a: '#120d07', b: '#ffd7a0', mask: ['grid', 'mask'] }],
    out: ['output.surface', 2, 0, { color: '#d9cfbd', roughness: 0.45, height: ['grid', 'height'], emission: ['glow', 'color'], power: 6, tile: 1, depth: 3, variation: 0 }],
  }),
]
export const presetGraph = (id: string): Graph | undefined => MATERIAL_PRESETS.find((item) => item.id === id)?.graph

export const defaultMaterialGraph = (): Graph => buildGraph({
  noise: ['pattern.noise', 0, 0, { scale: 6 }],
  tone: ['color.ramp', 1, 0, { value: ['noise', 'value'], low: '#6f6b64', mid: '#918c82', high: '#aca698' }],
  out: ['output.surface', 2, 0, { color: ['tone', 'color'], height: ['noise', 'value'], tile: 2, depth: 4 }],
})
