import { G, useGame } from '../store'
import { LORE } from '../story'

export function unlockLore(id: string) {
  const s = G()
  if (s.lore.includes(id) || !LORE[id]) return
  useGame.setState({ lore: [...s.lore, id] })
  s.note(`Архив: ${LORE[id].title}`, 'info')
}
