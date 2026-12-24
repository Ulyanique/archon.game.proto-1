import type { Graph, GraphNode, NodeDef, NodeRegistry, PinDef } from '../../engine/graph/types'
import { connect } from '../../engine/graph/edit'

export const NODE_WIDTH = 204, HEAD = 26, ROW = 24, PAD = 6
export type NodeRow = { kind: 'out' | 'in'; pin: PinDef } | { kind: 'field'; field: NonNullable<NodeDef['fields']>[number] } | { kind: 'exec'; input: PinDef | null; output: PinDef | null }

/** Строки узла. Координаты пинов считаются, а не измеряются в DOM: связи не отстают от узлов. */
export function nodeRows(definition: NodeDef): NodeRow[] {
  const execIn = definition.inputs.filter((pin) => pin.type === 'exec'), execOut = definition.outputs.filter((pin) => pin.type === 'exec')
  const rows: NodeRow[] = []
  for (let index = 0; index < Math.max(execIn.length, execOut.length); index++) rows.push({ kind: 'exec', input: execIn[index] ?? null, output: execOut[index] ?? null })
  for (const pin of definition.outputs) if (pin.type !== 'exec') rows.push({ kind: 'out', pin })
  for (const field of definition.fields ?? []) rows.push({ kind: 'field', field })
  for (const pin of definition.inputs) if (pin.type !== 'exec') rows.push({ kind: 'in', pin })
  return rows
}
const cache = new WeakMap<NodeDef, { rows: NodeRow[]; pins: Map<string, { x: number; y: number }> }>()
export function layout(definition: NodeDef) {
  let result = cache.get(definition)
  if (!result) {
    const rows = nodeRows(definition), pins = new Map<string, { x: number; y: number }>()
    rows.forEach((row, index) => {
      const y = HEAD + PAD / 2 + index * ROW + ROW / 2
      if (row.kind === 'exec') { if (row.input) pins.set(`in:${row.input.id}`, { x: 0, y }); if (row.output) pins.set(`out:${row.output.id}`, { x: NODE_WIDTH, y }) } else if (row.kind !== 'field') pins.set(`${row.kind}:${row.pin.id}`, { x: row.kind === 'in' ? 0 : NODE_WIDTH, y })
    })
    result = { rows, pins }
    cache.set(definition, result)
  }
  return result
}
export const nodeHeight = (definition: NodeDef | undefined) => HEAD + PAD + (definition ? layout(definition).rows.length : 1) * ROW
export function pinPoint(graph: Graph, registry: NodeRegistry, node: string, side: 'in' | 'out', pin: string): { x: number; y: number } | null {
  const item = graph.nodes.find((entry) => entry.id === node), definition = item && registry.get(item.type), at = definition && layout(definition).pins.get(`${side}:${pin}`)
  return item && at ? { x: item.x + at.x, y: item.y + at.y } : null
}
export interface PinTarget { node: string; side: 'in' | 'out'; pin: string; x: number; y: number }
/** Ближайший разъём, к которому провод действительно можно подключить. Радиус — в координатах графа. */
export function nearestPin(graph: Graph, registry: NodeRegistry, from: { node: string; side: 'in' | 'out'; pin: string }, at: { x: number; y: number }, radius: number): PinTarget | null {
  const side = from.side === 'out' ? 'in' : 'out'
  let best: PinTarget | null = null, reach = radius
  for (const node of graph.nodes) {
    const definition = registry.get(node.type)
    if (!definition || node.id === from.node || at.x < node.x - radius || at.x > node.x + NODE_WIDTH + radius) continue
    for (const [key, spot] of layout(definition).pins) {
      if (!key.startsWith(`${side}:`)) continue
      const x = node.x + spot.x, y = node.y + spot.y, far = Math.hypot(x - at.x, y - at.y), pin = key.slice(side.length + 1)
      if (far >= reach) continue
      // Та же проверка, что при соединении: типы, лишние связи и циклы по данным.
      if (connect(graph, registry, side === 'in' ? { from: from.node, out: from.pin, to: node.id, in: pin } : { from: node.id, out: pin, to: from.node, in: from.pin }).error) continue
      reach = far
      best = { node: node.id, side, pin, x, y }
    }
  }
  return best
}
export const wirePath = (a: { x: number; y: number }, b: { x: number; y: number }) => { const bend = Math.max(36, Math.min(160, Math.abs(b.x - a.x) * 0.5)); return `M${a.x} ${a.y}C${a.x + bend} ${a.y} ${b.x - bend} ${b.y} ${b.x} ${b.y}` }
export function graphBounds(nodes: readonly GraphNode[], registry: NodeRegistry) {
  if (!nodes.length) return { x: 0, y: 0, width: 400, height: 300 }
  const x = Math.min(...nodes.map((node) => node.x)), y = Math.min(...nodes.map((node) => node.y))
  return { x, y, width: Math.max(...nodes.map((node) => node.x + NODE_WIDTH)) - x, height: Math.max(...nodes.map((node) => node.y + nodeHeight(registry.get(node.type)))) - y }
}
/** Раскладка по слоям: данные и исполнение идут слева направо без пересечения узлов. */
export function arrange(graph: Graph, registry: NodeRegistry): Graph {
  const depth = new Map<string, number>(graph.nodes.map((node) => [node.id, 0]))
  for (let pass = 0; pass < graph.nodes.length; pass++) { let changed = false; for (const link of graph.links) { const next = depth.get(link.from)! + 1; if (next > depth.get(link.to)! && next < graph.nodes.length) { depth.set(link.to, next); changed = true } } if (!changed) break }
  const columns = new Map<number, GraphNode[]>()
  for (const node of graph.nodes) { const key = depth.get(node.id)!; columns.set(key, [...(columns.get(key) ?? []), node]) }
  const place = new Map<string, { x: number; y: number }>()
  for (const [column, nodes] of columns) { let y = 40; for (const node of [...nodes].sort((a, b) => a.y - b.y)) { place.set(node.id, { x: 40 + column * (NODE_WIDTH + 64), y }); y += nodeHeight(registry.get(node.type)) + 28 } }
  return { ...graph, nodes: graph.nodes.map((node) => ({ ...node, ...place.get(node.id)! })) }
}
