import { Color } from 'three'
import type { Graph, GraphNode, GraphValue, PinType } from '../graph/types'
import { findOutput, hasGraphErrors, nodeValue, validateGraph } from '../graph/validate'
import { MATERIAL_REGISTRY } from './nodes'

export interface SurfaceSettings {
  tile: number
  depth: number
  projection: 'box' | 'triplanar' | 'uv'
  space: 'object' | 'world'
  variation: number
  dust: number
  dustColor: string
  sides: boolean
  transparent: boolean
  emissive: boolean
  power: number
}
export interface CompiledMaterial {
  /** Тело функций graphHeight/graphSurface; меняется только при изменении структуры графа. */
  glsl: string
  /** Числа и цвета графа — uniform-ы: ползунок не вызывает перекомпиляцию шейдера. */
  uniforms: Record<string, number | [number, number, number]>
  settings: SurfaceSettings
  /** Ключ запечённых карт: одинаковые материалы используют одни текстуры. */
  key: string
}

const GLSL_TYPE: Partial<Record<PinType, string>> = { number: 'float', color: 'vec3', vec3: 'vec3', uv: 'vec2' }
const linear = new Color()
const toLinear = (value: GraphValue | undefined): [number, number, number] => {
  if (Array.isArray(value)) return value
  if (typeof value === 'number') return [value, value, value]
  linear.set(typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : '#808080')
  return [linear.r, linear.g, linear.b]
}
const convert = (code: string, from: PinType, to: PinType) => {
  if (from === to || (GLSL_TYPE[from] === GLSL_TYPE[to])) return code
  if (from === 'number') return `vec3(${code})`
  if (to === 'number') return `dot(${code}, vec3(.2126, .7152, .0722))`
  return code
}

/** Переводит граф в GLSL запекания. Узлы без пути к выходу не попадают в шейдер. */
export function compileMaterialGraph(graph: Graph): CompiledMaterial {
  const issues = validateGraph(graph, MATERIAL_REGISTRY)
  if (hasGraphErrors(issues)) throw new Error(issues.find((issue) => issue.level === 'error')!.message)
  const sink = graph.nodes.find((node) => node.type === 'output.surface')
  if (!sink) throw new Error('В графе нет узла «Поверхность»')
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]))
  const links = new Map(graph.links.map((link) => [`${link.to}:${link.in}`, link]))
  const uniforms: CompiledMaterial['uniforms'] = {}
  const names = new Map<string, string>()

  const emit = (roots: readonly string[]): { body: string; result: Record<string, string> } => {
    const lines: string[] = []
    const done = new Set<string>()
    const name = (node: GraphNode) => { let id = names.get(node.id); if (!id) { id = `v${names.size}`; names.set(node.id, id) } return id }
    const constant = (node: GraphNode, pin: string, type: PinType, raw: GraphValue | undefined) => {
      if (type === 'uv') return 'uv'
      const id = `u_${name(node)}_${pin}`
      uniforms[id] = type === 'number' ? (typeof raw === 'number' && Number.isFinite(raw) ? raw : 0) : toLinear(raw)
      return id
    }
    const read = (node: GraphNode, pin: string): string => {
      const definition = MATERIAL_REGISTRY.get(node.type)!
      const type = definition.inputs.find((item) => item.id === pin)!.type
      const link = links.get(`${node.id}:${pin}`)
      if (!link) return constant(node, pin, type, nodeValue(node, definition, pin))
      const source = nodes.get(link.from)!
      build(source)
      return convert(`${name(source)}_${link.out}`, findOutput(MATERIAL_REGISTRY.get(source.type), link.out)!.type, type)
    }
    const build = (node: GraphNode) => {
      if (done.has(node.id)) return
      done.add(node.id)
      const definition = MATERIAL_REGISTRY.get(node.type)!
      const field = (id: string) => nodeValue(node, definition, id)
      const i = (pin: string) => read(node, pin)
      const id = name(node)
      const one = (type: string, pin: string, code: string) => lines.push(`${type} ${id}_${pin} = ${code};`)
      switch (node.type) {
        case 'pattern.noise': one('float', 'value', `g_fbm(${i('uv')}, ${i('scale')}, ${i('detail')}, ${i('roughness')}, ${i('seed')})`); break
        case 'pattern.cells': lines.push(`vec3 ${id}_c = g_cells(${i('uv')}, ${i('scale')}, ${i('jitter')}, ${i('seed')});`, `float ${id}_distance = ${id}_c.x, ${id}_edge = ${id}_c.y, ${id}_id = ${id}_c.z;`); break
        case 'pattern.cracks': one('float', 'value', `g_cracks(${i('uv')}, ${i('scale')}, ${i('width')}, ${i('breakup')}, ${i('seed')})`); break
        case 'pattern.brick': lines.push(`vec3 ${id}_c = g_brick(${i('uv')}, ${i('columns')}, ${i('rows')}, ${i('gap')}, ${i('bevel')}, ${i('shift')});`, `float ${id}_mask = ${id}_c.x, ${id}_height = ${id}_c.y, ${id}_id = ${id}_c.z;`); break
        case 'pattern.planks': lines.push(`vec3 ${id}_c = g_planks(${i('uv')}, ${i('count')}, ${i('gap')}, ${i('knots')}, ${i('seed')});`, `float ${id}_mask = ${id}_c.x, ${id}_grain = ${id}_c.y, ${id}_id = ${id}_c.z;`); break
        case 'pattern.wave': one('float', 'value', `g_wave(${i('uv')}.${field('direction') === 'y' ? 'y' : 'x'}, ${i('count')}, ${['sine', 'trapezoid', 'saw', 'line'].indexOf(String(field('shape')))})`); break
        case 'pattern.spots': one('float', 'value', `g_spots(${i('uv')}, ${i('scale')}, ${i('coverage')}, ${i('softness')}, ${i('seed')})`); break
        case 'pattern.scratches': one('float', 'value', `g_scratches(${i('uv')}, ${i('density')}, ${i('amount')}, ${i('seed')})`); break
        case 'pattern.rivets': one('float', 'value', `g_rivets(${i('uv')}, ${i('columns')}, ${i('rows')}, ${i('size')})`); break
        case 'pattern.tread': one('float', 'value', `g_tread(${i('uv')}, ${i('scale')})`); break
        case 'coord.transform': { const base = i('uv'); one('vec2', 'uv', `fract(${field('turn') === true ? `${base}.yx` : base} * floor(vec2(${i('x')}, ${i('y')}) + .5) + vec2(${i('dx')}, ${i('dy')}))`); break }
        case 'coord.warp': { const base = i('uv'), s = i('scale'); one('vec2', 'uv', `fract(${base} + (vec2(g_fbm(${base}, ${s}, 3., .5, 21.), g_fbm(${base}, ${s}, 3., .5, 43.)) - .5) * ${i('amount')})`); break }
        case 'value.number': one('float', 'value', constant(node, 'number', 'number', field('number'))); break
        case 'value.color': one('vec3', 'color', constant(node, 'color', 'color', field('color'))); break
        case 'math.op': { const a = i('a'), b = i('b'); one('float', 'value', { add: `${a} + ${b}`, sub: `${a} - ${b}`, mul: `${a} * ${b}`, min: `min(${a}, ${b})`, max: `max(${a}, ${b})`, pow: `pow(max(${a}, 0.), ${b})`, screen: `1. - (1. - ${a}) * (1. - ${b})` }[String(field('op'))] ?? `${a} * ${b}`); break }
        case 'math.range': { const t = `clamp((${i('value')} - ${i('from0')}) / max(abs(${i('from1')} - ${i('from0')}), 1e-4) * sign(${i('from1')} - ${i('from0')} + 1e-6), 0., 1.)`; one('float', 'value', `mix(${i('to0')}, ${i('to1')}, ${field('smooth') === true ? `smoothstep(0., 1., ${t})` : t})`); break }
        case 'math.invert': one('float', 'value', `1. - ${i('value')}`); break
        case 'math.mix': one('float', 'value', `mix(${i('a')}, ${i('b')}, clamp(${i('mask')}, 0., 1.))`); break
        case 'color.mix': { const a = i('a'), b = i('b'); const blend = { multiply: `${a} * ${b}`, overlay: `g_overlay(${a}, ${b})`, add: `${a} + ${b}` }[String(field('mode'))] ?? b; one('vec3', 'color', `mix(${a}, ${blend}, clamp(${i('mask')}, 0., 1.))`); break }
        case 'color.ramp': { const t = i('value'), p = i('pivot'); one('vec3', 'color', `${t} < ${p} ? mix(${i('low')}, ${i('mid')}, clamp(${t} / ${p}, 0., 1.)) : mix(${i('mid')}, ${i('high')}, clamp((${t} - ${p}) / (1. - ${p}), 0., 1.))`); break }
        case 'color.adjust': one('vec3', 'color', `g_hsv(${i('color')}, ${i('hue')}, ${i('saturation')}, ${i('brightness')}, ${i('contrast')})`); break
        default: throw new Error(`Узел «${node.type}» не компилируется`)
      }
    }
    const result = Object.fromEntries(roots.map((pin) => [pin, read(sink, pin)]))
    return { body: lines.join('\n  '), result }
  }

  const height = emit(['height'])
  const surface = emit(['color', 'roughness', 'metalness', 'occlusion', 'emission', 'opacity'])
  const glsl = `float graphHeight(vec2 uv) {\n  ${height.body}\n  return ${height.result.height};\n}
void graphSurface(vec2 uv, out vec3 color, out vec3 orm, out vec3 emission, out float opacity) {
  ${surface.body}
  color = ${surface.result.color}; orm = vec3(${surface.result.occlusion}, ${surface.result.roughness}, ${surface.result.metalness});
  emission = ${surface.result.emission}; opacity = ${surface.result.opacity};
}`
  const definition = MATERIAL_REGISTRY.get(sink.type)!
  const field = (id: string) => nodeValue(sink, definition, id)
  const number = (id: string, fallback: number) => { const raw = field(id); return typeof raw === 'number' && Number.isFinite(raw) ? raw : fallback }
  const connected = (pin: string) => links.has(`${sink.id}:${pin}`)
  const emission = field('emission')
  const settings: SurfaceSettings = {
    tile: Math.max(0.05, number('tile', 2)), depth: Math.max(0, number('depth', 6)),
    projection: field('projection') as SurfaceSettings['projection'], space: field('space') as SurfaceSettings['space'],
    variation: number('variation', 0), dust: number('dust', 0), dustColor: String(field('dustColor')), sides: field('sides') === true,
    transparent: connected('opacity') || number('opacity', 1) < 1,
    emissive: connected('emission') || (typeof emission === 'string' && emission.toLowerCase() !== '#000000'),
    power: number('power', 1),
  }
  return { glsl, uniforms, settings, key: `${settings.tile}|${settings.depth}|${settings.emissive ? 1 : 0}|${JSON.stringify(uniforms)}|${glsl}` }
}
