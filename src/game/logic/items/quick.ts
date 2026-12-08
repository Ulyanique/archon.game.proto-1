import { G, useGame } from '../../store'

export function assignQuick(slot: number, id: string | null) {
  const q = [...G().quick]
  q[slot] = id
  useGame.setState({ quick: q })
}
