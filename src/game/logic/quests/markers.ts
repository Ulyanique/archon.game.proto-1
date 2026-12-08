import { G } from '../../store'
import { QUESTS } from '../../story'

export function questMarkers(): { x: number; z: number; title: string }[] {
  const out: { x: number; z: number; title: string }[] = []
  for (const [id, q] of Object.entries(G().quests)) {
    if (q.status !== 'active') continue
    const m = QUESTS[id].marker?.(q.stage)
    if (m) out.push({ x: m[0], z: m[1], title: QUESTS[id].title })
  }
  return out
}
