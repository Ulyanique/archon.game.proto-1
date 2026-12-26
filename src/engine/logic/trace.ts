import type { GraphValue } from '../graph/types'

/** Что произошло в одном графе с прошлого снимка. Провода названы парой «узел:выход». */
export interface GraphTrace { owner: string | null; nodes: [id: string, runs: number][]; values: [wire: string, value: string][] }

const VALUE_LENGTH = 24
export const showValue = (value: GraphValue | undefined) => {
  const text = Array.isArray(value) ? value.map((n) => Number(n).toFixed(1)).join(', ') : typeof value === 'number' ? String(Math.round(value * 100) / 100) : typeof value === 'boolean' ? (value ? 'да' : 'нет') : String(value ?? '')
  return text.length > VALUE_LENGTH ? `${text.slice(0, VALUE_LENGTH - 1)}…` : text
}

/** Журнал исполнения. Пока его не включили, исполнитель графов не платит за него ничего. */
export class LogicTrace {
  private readonly graphs = new Map<string | null, { nodes: Map<string, number>; values: Map<string, GraphValue> }>()
  private graph(owner: string | null) {
    let graph = this.graphs.get(owner)
    if (!graph) this.graphs.set(owner, (graph = { nodes: new Map(), values: new Map() }))
    return graph
  }
  run(owner: string | null, node: string) { const { nodes } = this.graph(owner); nodes.set(node, (nodes.get(node) ?? 0) + 1) }
  value(owner: string | null, wire: string, value: GraphValue) { this.graph(owner).values.set(wire, value) }
  /** Отдаёт накопленное и начинает заново: размер посылки зависит от событий, а не от длины игры. */
  take(): GraphTrace[] {
    const result: GraphTrace[] = []
    for (const [owner, { nodes, values }] of this.graphs) if (nodes.size || values.size) result.push({ owner, nodes: [...nodes], values: [...values].map(([wire, value]) => [wire, showValue(value)]) })
    this.graphs.clear()
    return result
  }
}
