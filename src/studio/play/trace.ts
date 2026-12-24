import { create } from 'zustand'
import type { PlayTrace } from '../../project/play-protocol'

export interface LiveGraph { runs: Record<string, number>; values: Record<string, string>; errors: Record<string, string> }
/** Последний запуск: остаётся на узлах и после остановки, чтобы разобрать, что сработало. */
interface TraceState { graphs: Record<string, LiveGraph> }
export const useTrace = create<TraceState>(() => ({ graphs: {} }))
export const traceKey = (owner: string | null) => owner ?? '#level'

export const clearTrace = () => useTrace.setState({ graphs: {} })
export function applyTrace({ graphs, errors }: PlayTrace) {
  useTrace.setState((state) => {
    const next = { ...state.graphs }
    const touch = (owner: string | null) => { const key = traceKey(owner), old = next[key]; return (next[key] = { runs: { ...old?.runs }, values: { ...old?.values }, errors: { ...old?.errors } }) }
    for (const graph of graphs) {
      const live = touch(graph.owner)
      for (const [id, count] of graph.nodes) live.runs[id] = (live.runs[id] ?? 0) + count
      for (const [wire, value] of graph.values) live.values[wire] = value
    }
    for (const error of errors) if (error.node) touch(error.owner).errors[error.node] = error.message
    return { graphs: next }
  })
}
