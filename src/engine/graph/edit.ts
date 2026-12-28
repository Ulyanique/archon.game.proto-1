import type { Graph, GraphLink, GraphNode, GraphValue, NodeRegistry } from './types'
import { findDataCycle, findOutput, linkProblem } from './validate'

/** Чистые операции правки графа. Возвращают новый граф и не меняют исходный. */
export function nextGraphId(items: readonly { id: string }[], prefix: string): string {
  const used = new Set(items.map((item) => item.id))
  for (let index = items.length + 1; ; index++) if (!used.has(`${prefix}${index}`)) return `${prefix}${index}`
}

export function addNode(graph: Graph, type: string, x: number, y: number, values?: Record<string, GraphValue>): { graph: Graph; id: string } {
  const id = nextGraphId(graph.nodes, 'n')
  const node: GraphNode = { id, type, x: Math.round(x), y: Math.round(y), ...(values ? { values } : {}) }
  return { graph: { ...graph, nodes: [...graph.nodes, node] }, id }
}

export function removeNodes(graph: Graph, ids: ReadonlySet<string>, registry: NodeRegistry): Graph {
  const removable = new Set(graph.nodes.filter((node) => ids.has(node.id) && !registry.get(node.type)?.sink).map((node) => node.id))
  return {
    ...graph,
    nodes: graph.nodes.filter((node) => !removable.has(node.id)),
    links: graph.links.filter((link) => !removable.has(link.from) && !removable.has(link.to)),
  }
}

/** Соединяет пины, вытесняя прежнюю связь: вход данных и выход исполнения принимают одну. */
export function connect(graph: Graph, registry: NodeRegistry, link: Omit<GraphLink, 'id'>): { graph: Graph; error: string | null } {
  const problem = linkProblem(graph, registry, link)
  if (problem) return { graph, error: problem }
  const source = graph.nodes.find((node) => node.id === link.from)!
  const exec = findOutput(registry.get(source.type), link.out)?.type === 'exec'
  const links = graph.links.filter((item) => (exec ? !(item.from === link.from && item.out === link.out) : !(item.to === link.to && item.in === link.in)))
  const next: Graph = { ...graph, links: [...links, { ...link, id: nextGraphId(graph.links, 'l') }] }
  if (findDataCycle(next, registry)) return { graph, error: 'Соединение создаёт цикл по данным' }
  return { graph: next, error: null }
}

export function setNodeValue(graph: Graph, id: string, key: string, value: GraphValue): Graph {
  return { ...graph, nodes: graph.nodes.map((node) => (node.id === id ? { ...node, values: { ...node.values, [key]: value } } : node)) }
}

/** Копирует узлы вместе с внутренними связями; внешние связи не переносятся. */
export function duplicateNodes(graph: Graph, ids: ReadonlySet<string>, registry: NodeRegistry, offset = 32): { graph: Graph; ids: string[] } {
  let result = graph
  const renamed = new Map<string, string>()
  for (const node of graph.nodes) {
    if (!ids.has(node.id) || registry.get(node.type)?.sink) continue
    const added = addNode(result, node.type, node.x + offset, node.y + offset, node.values ? { ...node.values } : undefined)
    result = added.graph
    renamed.set(node.id, added.id)
  }
  const links = [...result.links]
  for (const link of graph.links) {
    const from = renamed.get(link.from)
    const to = renamed.get(link.to)
    if (from && to) links.push({ ...link, id: nextGraphId(links, 'l'), from, to })
  }
  return { graph: { ...result, links }, ids: [...renamed.values()] }
}
