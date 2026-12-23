import type { Graph, GraphLink, GraphNode, GraphValue, NodeDef, NodeRegistry, PinDef, PinType } from './types'

export interface GraphIssue {
  level: 'error' | 'warning'
  message: string
  node?: string
  link?: string
}

export const MAX_GRAPH_NODES = 512
export const MAX_GRAPH_LINKS = 2048

const BROADCAST: Record<PinType, readonly PinType[]> = {
  exec: ['exec'],
  number: ['number', 'vec3', 'color', 'string', 'boolean', 'any'],
  boolean: ['boolean', 'number', 'string', 'any'],
  string: ['string', 'any'],
  vec3: ['vec3', 'color', 'string', 'any'],
  color: ['color', 'vec3', 'number', 'any'],
  uv: ['uv'],
  object: ['object', 'string', 'any'],
  mesh: ['mesh'],
  any: ['any', 'number', 'boolean', 'string', 'vec3', 'color', 'object'],
}

/** Можно ли подключить выход одного типа ко входу другого без потери смысла. */
export function pinsCompatible(from: PinType, to: PinType): boolean {
  return BROADCAST[from].includes(to)
}

export const findInput = (definition: NodeDef | undefined, pin: string): PinDef | undefined => definition?.inputs.find((item) => item.id === pin)
export const findOutput = (definition: NodeDef | undefined, pin: string): PinDef | undefined => definition?.outputs.find((item) => item.id === pin)

/** Значение поля или неподключённого входа с учётом значений по умолчанию. */
export function nodeValue(node: GraphNode, definition: NodeDef, id: string): GraphValue | undefined {
  const own = node.values?.[id]
  if (own !== undefined) return own
  return definition.fields?.find((field) => field.id === id)?.value ?? findInput(definition, id)?.value
}

export function isGraphShape(value: unknown): value is Graph {
  if (!value || typeof value !== 'object') return false
  const graph = value as Partial<Graph>
  if (graph.version !== 1 || !Array.isArray(graph.nodes) || !Array.isArray(graph.links)) return false
  if (graph.nodes.length > MAX_GRAPH_NODES || graph.links.length > MAX_GRAPH_LINKS) return false
  const text = (item: unknown, max = 80) => typeof item === 'string' && item.length > 0 && item.length <= max
  const scalar = (item: unknown) =>
    typeof item === 'boolean' ||
    (typeof item === 'number' && Number.isFinite(item)) ||
    (typeof item === 'string' && item.length <= 4000) ||
    (Array.isArray(item) && item.length === 3 && item.every((entry) => typeof entry === 'number' && Number.isFinite(entry)))
  return (
    graph.nodes.every(
      (node) =>
        !!node && text(node.id) && text(node.type) && Number.isFinite(node.x) && Number.isFinite(node.y) &&
        (node.values === undefined || (typeof node.values === 'object' && node.values !== null && Object.values(node.values).every(scalar))),
    ) && graph.links.every((link) => !!link && text(link.id) && text(link.from) && text(link.out) && text(link.to) && text(link.in))
  )
}

/** Циклы по данным недопустимы; по исполнению — разрешены и ограничены бюджетом VM. */
export function findDataCycle(graph: Graph, registry: NodeRegistry): string[] | null {
  const incoming = new Map<string, string[]>()
  const types = new Map(graph.nodes.map((node) => [node.id, node.type]))
  for (const link of graph.links) {
    if (findOutput(registry.get(types.get(link.from) ?? ''), link.out)?.type === 'exec') continue
    const list = incoming.get(link.to)
    if (list) list.push(link.from)
    else incoming.set(link.to, [link.from])
  }
  const state = new Map<string, 1 | 2>()
  const path: string[] = []
  const visit = (id: string): string[] | null => {
    if (state.get(id) === 2) return null
    if (state.get(id) === 1) return path.slice(path.indexOf(id))
    state.set(id, 1)
    path.push(id)
    for (const source of incoming.get(id) ?? []) {
      const cycle = visit(source)
      if (cycle) return cycle
    }
    path.pop()
    state.set(id, 2)
    return null
  }
  for (const node of graph.nodes) {
    const cycle = visit(node.id)
    if (cycle) return cycle
  }
  return null
}

/** Причина, по которой связь нельзя создать, либо null. Одна проверка для UI и загрузки. */
export function linkProblem(graph: Graph, registry: NodeRegistry, link: Omit<GraphLink, 'id'>): string | null {
  const from = graph.nodes.find((node) => node.id === link.from)
  const to = graph.nodes.find((node) => node.id === link.to)
  if (!from || !to) return 'Связь ведёт к отсутствующему узлу'
  if (from.id === to.id) return 'Узел нельзя соединить с самим собой'
  const output = findOutput(registry.get(from.type), link.out)
  const input = findInput(registry.get(to.type), link.in)
  if (!output || !input) return 'Связь ведёт к отсутствующему пину'
  if (!pinsCompatible(output.type, input.type)) return `Типы не совместимы: ${output.type} → ${input.type}`
  return null
}

export function validateGraph(graph: Graph, registry: NodeRegistry): GraphIssue[] {
  const issues: GraphIssue[] = []
  const ids = new Set<string>()
  for (const node of graph.nodes) {
    if (ids.has(node.id)) issues.push({ level: 'error', message: `Повторный ID узла ${node.id}`, node: node.id })
    ids.add(node.id)
    if (!registry.has(node.type)) issues.push({ level: 'error', message: `Неизвестный узел «${node.type}»`, node: node.id })
  }
  const connected = new Set<string>()
  const execOutputs = new Set<string>()
  for (const link of graph.links) {
    const problem = linkProblem(graph, registry, link)
    if (problem) {
      issues.push({ level: 'error', message: problem, node: link.to, link: link.id })
      continue
    }
    const source = graph.nodes.find((node) => node.id === link.from)!
    const exec = findOutput(registry.get(source.type), link.out)?.type === 'exec'
    const key = exec ? `${link.from}:${link.out}` : `${link.to}:${link.in}`
    const seen = exec ? execOutputs : connected
    if (seen.has(key)) {
      issues.push({ level: 'error', message: exec ? 'Выход исполнения подключён дважды' : 'Вход подключён дважды', node: exec ? link.from : link.to, link: link.id })
    }
    seen.add(key)
    connected.add(`${link.to}:${link.in}`)
  }
  for (const node of graph.nodes) {
    for (const input of registry.get(node.type)?.inputs ?? []) {
      if (input.required && !connected.has(`${node.id}:${input.id}`)) {
        issues.push({ level: 'warning', message: `Не подключён вход «${input.label}»`, node: node.id })
      }
    }
  }
  const cycle = findDataCycle(graph, registry)
  if (cycle) issues.push({ level: 'error', message: 'Цикл по данным: узел зависит от собственного результата', node: cycle[0] })
  return issues
}

export const hasGraphErrors = (issues: readonly GraphIssue[]) => issues.some((issue) => issue.level === 'error')
