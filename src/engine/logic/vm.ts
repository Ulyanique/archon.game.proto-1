import type { Graph, GraphNode, GraphValue, GraphVec3 } from '../graph/types'
import { findOutput, hasGraphErrors, nodeValue, validateGraph } from '../graph/validate'
import { LOGIC_REGISTRY } from './nodes'
import { LogicTrace } from './trace'

/** Всё, что логика может сделать с миром. Игра и тесты дают разные реализации. */
export interface LogicHost {
  playerPosition(): GraphVec3
  objectPosition(id: string): GraphVec3 | null
  moveObject(id: string, offset: GraphVec3, seconds: number, ease: boolean): void
  rotateObject(id: string, degrees: GraphVec3, seconds: number, ease: boolean): void
  setVisible(id: string, visible: boolean): void
  setLight(id: string, intensity: number): void
  setLightColor(id: string, color: string): void
  impulse(id: string, impulse: GraphVec3): void
  setSound(id: string, on: boolean): void
  heal(amount: number): void
  damage(amount: number): void
  teleport(position: GraphVec3): void
  give(item: string, count: number): void
  hasItem(item: string): boolean
  setFlag(name: string, value: boolean): void
  getFlag(name: string): boolean
  message(text: string): void
  sound(name: string): void
  setTime(hour: number, seconds: number): void
  /** Час на часах уровня, 0–24. */
  hour?(): number
  /** Уровень воды сцены: прилив, затопление. Без воды в сцене ничего не делает. */
  setWater?(level: number, seconds: number): void
  quest(id: string, stage: string): void
  mood(name: string): void
}
export interface UsePrompt { objectId: string; prompt: string; run(): void }

export interface LogicInstanceSavedState {
  owner: string | null
  state: Record<string, number>
  outputs: Record<string, GraphValue>
}
export interface LogicSavedState {
  started: boolean
  time: number
  lastHour?: number
  variables: Record<string, GraphValue>
  instances: LogicInstanceSavedState[]
}

/** Предел шагов за кадр: бесконечный цикл останавливает граф, а не вкладку браузера. */
export const LOGIC_STEP_BUDGET = 4000
const MAX_SIGNAL_DEPTH = 64
const vec = (value: unknown): GraphVec3 => (Array.isArray(value) ? (value as GraphVec3) : [Number(value) || 0, Number(value) || 0, Number(value) || 0])
const truthy = (value: unknown) => value === true || (typeof value === 'number' && value !== 0) || (typeof value === 'string' && value !== '' && value !== 'false')
/** Прошли ли часы отметку. Скачок на полсуток и больше — это перевод стрелок, а не ход времени. */
const passed = (from: number, to: number, mark: number) => { const gone = (to - from + 24) % 24, wait = (mark - from + 48) % 24; return gone > 0 && gone < 12 && wait > 0 && wait <= gone }
const show = (value: unknown) => (Array.isArray(value) ? value.map((n) => Number(n).toFixed(1)).join(', ') : typeof value === 'number' ? String(Math.round(value * 100) / 100) : typeof value === 'boolean' ? (value ? 'да' : 'нет') : String(value ?? ''))

interface Instance {
  graph: Graph
  owner: string | null
  nodes: Map<string, GraphNode>
  data: Map<string, { from: string; out: string }>
  exec: Map<string, string>
  state: Map<string, number>
  outputs: Map<string, GraphValue>
  variables: Map<string, GraphValue>
  failed: boolean
}
/** Кадр исполнения: обычный шаг или незавершённый цикл. */
interface Frame { node: GraphNode; index?: number; count?: number }
interface Pending { time: number; order: number; run(): void }

/** Исполнитель графов уровня. Один экземпляр обслуживает общий граф и графы объектов. */
export class LogicRuntime {
  private readonly instances: Instance[] = []
  /** Переменные общие для уровня: лампа читает то, что записал рубильник. */
  private readonly variables = new Map<string, GraphValue>()
  private pending: Pending[] = []
  private order = 0
  private time = 0
  private steps = 0
  private signalDepth = 0
  private started = false
  private lastHour: number | undefined
  /** Журнал для студии: включается только при запуске из редактора. */
  trace: LogicTrace | null = null
  readonly errors: { owner: string | null; node?: string; message: string }[] = []

  constructor(private readonly host: LogicHost, private readonly random: () => number = Math.random) {}

  add(graph: Graph, owner: string | null) {
    const issues = validateGraph(graph, LOGIC_REGISTRY)
    if (hasGraphErrors(issues)) {
      const issue = issues.find((item) => item.level === 'error')!
      this.errors.push({ owner, message: issue.message, ...(issue.node ? { node: issue.node } : {}) })
      return
    }
    const nodes = new Map(graph.nodes.map((node) => [node.id, node]))
    const data = new Map<string, { from: string; out: string }>()
    const exec = new Map<string, string>()
    for (const link of graph.links) {
      if (findOutput(LOGIC_REGISTRY.get(nodes.get(link.from)!.type), link.out)!.type === 'exec') exec.set(`${link.from}:${link.out}`, link.to)
      else data.set(`${link.to}:${link.in}`, { from: link.from, out: link.out })
    }
    this.instances.push({ graph, owner, nodes, data, exec, state: new Map(), outputs: new Map(), variables: this.variables, failed: false })
  }

  /** Объекты, которые граф двигает: им нужна кинематическая коллизия вместо статической. */
  static movedObjects(graph: Graph, owner: string | null): Set<string> {
    const moved = new Set<string>()
    for (const node of graph.nodes) {
      if (!['object.move', 'object.rotate', 'object.visible'].includes(node.type)) continue
      const link = graph.links.find((item) => item.to === node.id && item.in === 'target')
      const source = link ? graph.nodes.find((item) => item.id === link.from) : null
      const id = source ? (source.values?.object ?? 'self') : (node.values?.target ?? 'self')
      if (id === 'self') { if (owner) moved.add(owner) } else if (typeof id === 'string') moved.add(id)
    }
    return moved
  }

  usePrompts(): UsePrompt[] {
    return this.instances.flatMap((instance) => instance.graph.nodes
      .filter((node) => node.type === 'event.use' && instance.owner)
      .map((node) => ({ objectId: instance.owner!, prompt: String(nodeValue(node, LOGIC_REGISTRY.get(node.type)!, 'prompt') || 'Использовать'), run: () => this.guard(instance, node, () => this.fire(instance, node.id, 'then')) })))
  }

  update(dt: number) {
    this.steps = 0
    this.time += dt
    if (!this.started) { this.started = true; this.dispatch('event.start') }
    if (this.pending.length) {
      const due = this.pending.filter((item) => item.time <= this.time).sort((a, b) => a.time - b.time || a.order - b.order)
      this.pending = this.pending.filter((item) => item.time > this.time)
      for (const item of due) item.run()
    }
    const player = this.host.playerPosition(), hour = this.host.hour?.()
    const lastHour = this.lastHour ?? hour
    this.lastHour = hour
    for (const instance of this.instances) {
      if (instance.failed) continue
      for (const node of instance.graph.nodes) {
        if (node.type === 'event.tick') { instance.outputs.set(`${node.id}:dt`, dt); this.guard(instance, node, () => this.fire(instance, node.id, 'then')) }
        else if (node.type === 'event.timer') {
          const period = Math.max(0.02, Number(nodeValue(node, LOGIC_REGISTRY.get(node.type)!, 'seconds')) || 1)
          const elapsed = (instance.state.get(node.id) ?? 0) + dt
          instance.state.set(node.id, elapsed >= period ? elapsed % period : elapsed)
          if (elapsed >= period) this.guard(instance, node, () => this.fire(instance, node.id, 'then'))
        } else if (node.type === 'event.hour') {
          if (hour !== undefined && lastHour !== undefined && passed(lastHour, hour, Number(nodeValue(node, LOGIC_REGISTRY.get(node.type)!, 'hour')) || 0)) this.guard(instance, node, () => this.fire(instance, node.id, 'then'))
        } else if (node.type === 'event.enter' || node.type === 'event.exit') {
          const center = instance.owner ? this.host.objectPosition(instance.owner) : null
          if (!center) continue
          const radius = Number(nodeValue(node, LOGIC_REGISTRY.get(node.type)!, 'radius')) || 2.5
          const inside = (center[0] - player[0]) ** 2 + (center[1] - player[1]) ** 2 + (center[2] - player[2]) ** 2 <= radius * radius ? 1 : 0
          const before = instance.state.get(node.id) ?? 0
          instance.state.set(node.id, inside)
          if (inside !== before && inside === (node.type === 'event.enter' ? 1 : 0)) this.guard(instance, node, () => this.fire(instance, node.id, 'then'))
        }
      }
    }
  }

  signal(name: string) {
    if (this.signalDepth >= MAX_SIGNAL_DEPTH) throw new Error('Сигналы вызывают друг друга по кругу')
    this.signalDepth++
    try { this.deliver(name) } finally { this.signalDepth-- }
  }
  private deliver(name: string) {
    for (const instance of this.instances) for (const node of instance.graph.nodes) {
      if (node.type === 'event.custom' && nodeValue(node, LOGIC_REGISTRY.get(node.type)!, 'name') === name) this.guard(instance, node, () => this.fire(instance, node.id, 'then'))
    }
  }
  private dispatch(type: string) {
    for (const instance of this.instances) for (const node of instance.graph.nodes) if (node.type === type) this.guard(instance, node, () => this.fire(instance, node.id, 'then'))
  }
  /** Ошибка одного графа отключает только его и попадает в журнал. */
  private guard(instance: Instance, node: GraphNode, work: () => void) {
    if (instance.failed) return
    try { work() } catch (error) {
      instance.failed = true
      this.errors.push({ owner: instance.owner, node: node.id, message: error instanceof Error ? error.message : String(error) })
    }
  }
  private fire(instance: Instance, nodeId: string, pin: string, resumed = false) {
    const stack: Frame[] = []
    if (!resumed) this.trace?.run(instance.owner, nodeId)
    this.push(instance, stack, nodeId, pin)
    while (stack.length) this.execute(instance, stack.pop()!, stack)
  }
  private push(instance: Instance, stack: Frame[], nodeId: string, pin: string) {
    const next = instance.exec.get(`${nodeId}:${pin}`)
    if (next) stack.push({ node: instance.nodes.get(next)! })
  }
  private later(instance: Instance, node: GraphNode, seconds: number, pin: string) {
    if (this.pending.length > 2000) throw new Error('Слишком много отложенных действий')
    this.pending.push({ time: this.time + Math.max(0, seconds), order: this.order++, run: () => this.guard(instance, node, () => this.fire(instance, node.id, pin, true)) })
  }

  private input(instance: Instance, node: GraphNode, pin: string, depth = 0): GraphValue {
    if (depth > 64) throw new Error('Слишком глубокая цепочка значений')
    const link = instance.data.get(`${node.id}:${pin}`)
    if (!link) return nodeValue(node, LOGIC_REGISTRY.get(node.type)!, pin) ?? 0
    const value = this.evaluate(instance, instance.nodes.get(link.from)!, link.out, depth + 1)
    this.trace?.value(instance.owner, `${link.from}:${link.out}`, value)
    return value
  }
  private evaluate(instance: Instance, node: GraphNode, out: string, depth: number): GraphValue {
    const definition = LOGIC_REGISTRY.get(node.type)!
    const get = (pin: string) => this.input(instance, node, pin, depth)
    const field = (id: string) => nodeValue(node, definition, id)
    const n = (pin: string) => Number(get(pin)) || 0
    switch (node.type) {
      case 'var.get': return instance.variables.get(show(get('name'))) ?? 0
      case 'flag.get': return this.host.getFlag(show(get('name')))
      case 'math.op': { const a = n('a'), b = n('b'); switch (field('op')) { case 'sub': return a - b; case 'mul': return a * b; case 'div': return b ? a / b : 0; case 'mod': return b ? ((a % b) + b) % b : 0; case 'min': return Math.min(a, b); case 'max': return Math.max(a, b); default: return a + b } }
      case 'math.compare': { const a = n('a'), b = n('b'); switch (field('op')) { case 'gt': return a > b; case 'lt': return a < b; case 'lte': return a <= b; case 'eq': return Math.abs(a - b) < 1e-6; case 'ne': return Math.abs(a - b) >= 1e-6; default: return a >= b } }
      case 'math.logic': { const a = truthy(get('a')), b = truthy(get('b')); switch (field('op')) { case 'or': return a || b; case 'not': return !a; case 'xor': return a !== b; default: return a && b } }
      case 'math.random': { const min = n('min'); return min + (n('max') - min) * this.random() }
      case 'math.wave': { const min = n('min'), t = Math.sin((this.time / Math.max(0.01, n('period'))) * Math.PI * 2) * 0.5 + 0.5; return min + (n('max') - min) * t }
      case 'math.vector': return [n('x'), n('y'), n('z')]
      case 'text.join': return show(get('a')) + show(get('b'))
      case 'object.ref': { const id = field('object'); return id === 'self' ? (instance.owner ?? '') : String(id) }
      case 'object.position': return this.host.objectPosition(this.object(instance, get('target'))) ?? [0, 0, 0]
      case 'player.position': return this.host.playerPosition()
      case 'player.distance': { const p = this.host.playerPosition(), o = this.host.objectPosition(this.object(instance, get('target'))); return o ? Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]) : 0 }
      case 'player.has': return this.host.hasItem(show(get('item')))
      default: return instance.outputs.get(`${node.id}:${out}`) ?? 0
    }
  }
  private object(instance: Instance, value: GraphValue): string { return value === 'self' || value === 0 || value === '' ? (instance.owner ?? '') : String(value) }

  /** Явный стек вместо рекурсии: длину цепочки ограничивает бюджет, а не стек вызовов JS. */
  private execute(instance: Instance, frame: Frame, stack: Frame[]): void {
    const { node } = frame
    if (++this.steps > LOGIC_STEP_BUDGET) throw new Error('Граф превысил бюджет шагов: вероятен бесконечный цикл')
    const next = (pin: string) => this.push(instance, stack, node.id, pin)
    if (frame.count !== undefined) {
      const index = frame.index ?? 0
      if (index >= frame.count) return next('then')
      instance.outputs.set(`${node.id}:index`, index)
      stack.push({ node, index: index + 1, count: frame.count })
      return next('body')
    }
    this.trace?.run(instance.owner, node.id)
    const definition = LOGIC_REGISTRY.get(node.type)!
    const get = (pin: string) => this.input(instance, node, pin)
    const n = (pin: string) => Number(get(pin)) || 0
    const target = () => this.object(instance, get('target'))
    const field = (id: string) => nodeValue(node, definition, id)
    const host = this.host
    switch (node.type) {
      case 'flow.branch': return next(truthy(get('condition')) ? 'true' : 'false')
      case 'flow.sequence': for (const pin of ['d', 'c', 'b', 'a']) next(pin); return
      case 'flow.delay': return this.later(instance, node, n('seconds'), 'then')
      case 'flow.loop': stack.push({ node, index: 0, count: Math.min(1000, Math.max(0, Math.round(n('count')))) }); return
      case 'flow.once': if (instance.state.get(node.id)) return; instance.state.set(node.id, 1); break
      case 'flow.toggle': { const on = !instance.state.get(node.id); instance.state.set(node.id, on ? 1 : 0); instance.outputs.set(`${node.id}:state`, on); return next(on ? 'a' : 'b') }
      case 'flow.signal': this.signal(show(get('name'))); break
      case 'var.set': instance.variables.set(show(get('name')), get('value')); break
      case 'var.add': { const name = show(get('name')); instance.variables.set(name, (Number(instance.variables.get(name)) || 0) + n('value')); break }
      case 'flag.set': host.setFlag(show(get('name')), truthy(get('value'))); break
      case 'object.move': host.moveObject(target(), vec(get('offset')), Math.max(0, n('seconds')), field('ease') !== false); break
      case 'object.rotate': host.rotateObject(target(), vec(get('angle')), Math.max(0, n('seconds')), field('ease') !== false); break
      case 'object.visible': host.setVisible(target(), truthy(get('visible'))); break
      case 'object.light': host.setLight(target(), Math.max(0, n('intensity'))); break
      case 'object.color': host.setLightColor(target(), show(get('color'))); break
      case 'object.impulse': host.impulse(target(), vec(get('impulse'))); break
      case 'object.sound': host.setSound(target(), truthy(get('on'))); break
      case 'player.heal': host.heal(n('amount')); break
      case 'player.damage': host.damage(n('amount')); break
      case 'player.teleport': host.teleport(vec(get('position'))); break
      case 'player.give': host.give(show(get('item')), Math.max(1, Math.min(99, Math.round(n('count'))))); break
      case 'world.message': host.message(show(get('text')).slice(0, 400)); break
      case 'world.sound': host.sound(String(field('sound'))); break
      case 'world.time': host.setTime(n('hour'), Math.max(0, n('seconds'))); break
      case 'world.water': host.setWater?.(n('level'), Math.max(0, n('seconds'))); break
      case 'world.quest': host.quest(show(get('quest')), show(get('stage'))); break
      case 'world.score': host.mood(String(field('mood'))); break
      default: throw new Error(`Узел «${definition.label}» не исполняется`)
    }
    next('then')
  }

  /** Снимок исполнения логики: переменные, флаги once/toggle, таймеры и событие старта. */
  saveState(): LogicSavedState {
    const variables: Record<string, GraphValue> = {}
    for (const [k, v] of this.variables) variables[k] = Array.isArray(v) ? ([v[0], v[1], v[2]] as GraphVec3) : v
    return {
      started: this.started,
      time: this.time,
      ...(this.lastHour !== undefined ? { lastHour: this.lastHour } : {}),
      variables,
      instances: this.instances.map((inst) => ({
        owner: inst.owner,
        state: Object.fromEntries(inst.state),
        outputs: Object.fromEntries([...inst.outputs].map(([k, v]) => [k, Array.isArray(v) ? ([v[0], v[1], v[2]] as GraphVec3) : v])),
      })),
    }
  }

  /** Восстановление логики без повторного срабатывания `event.start`. */
  restoreState(saved: LogicSavedState): void {
    this.variables.clear()
    for (const [k, v] of Object.entries(saved.variables ?? {})) this.variables.set(k, Array.isArray(v) ? ([v[0], v[1], v[2]] as GraphVec3) : v)
    this.started = saved.started
    this.time = Number.isFinite(saved.time) ? saved.time : 0
    this.lastHour = saved.lastHour
    this.pending = []
    for (let idx = 0; idx < this.instances.length; idx++) {
      const inst = this.instances[idx]!
      const match = saved.instances.find((item) => item.owner === inst.owner && this.instances.indexOf(inst) === idx) ?? saved.instances.find((item) => item.owner === inst.owner)
      if (!match) continue
      inst.state.clear()
      for (const [k, v] of Object.entries(match.state ?? {})) inst.state.set(k, v)
      inst.outputs.clear()
      for (const [k, v] of Object.entries(match.outputs ?? {})) inst.outputs.set(k, Array.isArray(v) ? ([v[0], v[1], v[2]] as GraphVec3) : v)
    }
  }
}

export const defaultLogicGraph = (): Graph => ({ version: 1, nodes: [{ id: 'start', type: 'event.start', x: 60, y: 80 }, { id: 'message', type: 'world.message', x: 320, y: 80, values: { text: 'Уровень запущен' } }], links: [{ id: 'l1', from: 'start', out: 'then', to: 'message', in: 'run' }] })
