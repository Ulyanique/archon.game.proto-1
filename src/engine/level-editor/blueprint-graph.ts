import type { LevelBehavior, LevelLogicGraph, LevelLogicNode, LevelLogicNodeType } from './document'

export interface BlueprintNodeDefaults {
  questId?: string
  questStage?: string
  terminalId?: string
}

/** Whether execution starting at the graph entry can reach at least one action node. */
export function hasReachableBlueprintAction(graph: LevelLogicGraph): boolean {
  const reachable = new Set<string>([graph.entry])
  const queue = [graph.entry]
  while (queue.length) {
    const current = queue.shift()!
    for (const link of graph.links) {
      if (link.from !== current || reachable.has(link.to)) continue
      reachable.add(link.to)
      queue.push(link.to)
    }
  }
  return graph.nodes.some((node) => reachable.has(node.id) && node.type.startsWith('action.'))
}

/** Translate a legacy trigger definition into the editable node graph without mutating it. */
export function createLegacyTriggerGraph(behavior: LevelBehavior): LevelLogicGraph {
  if (behavior.kind !== 'trigger') throw new TypeError('Only trigger behaviors can be converted to Blueprint graphs')
  const graph: LevelLogicGraph = {
    version: 1,
    entry: 'event_1',
    nodes: [{ id: 'event_1', type: 'event.proximity', position: [80, 170] }],
    links: [],
  }
  let previous = 'event_1'
  const add = (node: LevelLogicNode) => {
    const source = graph.nodes.find((candidate) => candidate.id === previous)
    graph.nodes.push(node)
    graph.links.push({
      id: `link_${graph.links.length + 1}`,
      from: previous,
      to: node.id,
      ...(source?.type === 'condition.flag' ? { output: 'true' as const } : {}),
    })
    previous = node.id
  }
  if (behavior.requiresFlag) add({ id: 'condition_1', type: 'condition.flag', position: [360, 170], flag: behavior.requiresFlag, expected: true })
  const position: [number, number] = [660, 170]
  if (behavior.id === 'message') add({ id: 'message_1', type: 'action.message', position, text: behavior.text || 'Событие активировано' })
  else if (behavior.id === 'heal') add({ id: 'heal_1', type: 'action.heal', position })
  else if (behavior.id === 'set_flag') add({ id: 'set_flag_1', type: 'action.setFlag', position, flag: behavior.flag || 'new_flag' })
  else if (behavior.id === 'quest_stage') add({ id: 'quest_1', type: 'action.questStage', position, target: behavior.target!, stage: behavior.stage! })
  else if (behavior.id === 'effects') add({ id: 'effects_1', type: 'action.effects', position, effects: (behavior.effects ?? [{ t: 'msg', text: 'Событие активировано' }]).map((effect) => ({ ...effect })) })
  else if (behavior.id === 'terminal') add({ id: 'terminal_1', type: 'action.terminal', position, target: behavior.target! })
  return graph
}

/** Build the domain defaults for a new Blueprint node; UI layout stays with the editor. */
export function createDefaultBlueprintNode(type: LevelLogicNodeType, index: number, defaults: BlueprintNodeDefaults = {}): LevelLogicNode {
  const position: [number, number] = [90 + (index % 3) * 280, 90 + Math.floor(index / 3) * 210]
  const id = `${type.split('.')[1]}_${index + 1}`
  if (type === 'condition.flag') return { id, type, position, flag: 'local_flag', expected: true }
  if (type === 'action.message') return { id, type, position, text: 'Событие активировано' }
  if (type === 'action.setFlag') return { id, type, position, flag: 'local_flag' }
  if (type === 'action.questStage') return { id, type, position, target: defaults.questId ?? '', stage: defaults.questStage ?? '' }
  if (type === 'action.effects') return { id, type, position, effects: [{ t: 'msg', text: 'Событие активировано' }] }
  if (type === 'action.terminal') return { id, type, position, target: defaults.terminalId ?? '' }
  return { id, type, position }
}
