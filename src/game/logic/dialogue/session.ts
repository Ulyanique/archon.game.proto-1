import { G, useGame } from '../../store'
import { DIALOGUES, NPCS, type DNode } from '../../story'
import { bus } from '../bus'
import { applyEffects } from '../effects'

export function openDialogue(npc: string, node?: string) {
  const d = DIALOGUES[npc]
  if (!d) return
  const start = node ?? d.entry()
  useGame.setState({ dialogue: { npc, node: start }, menu: null })
  applyEffects(d.nodes[start]?.eff)
  bus.emit('dialogueOpen', npc)
}

export function closeDialogue() {
  useGame.setState({ dialogue: null })
  bus.emit('dialogueClose')
}

export function currentNode(): DNode | null {
  const dlg = G().dialogue
  if (!dlg) return null
  return DIALOGUES[dlg.npc]?.nodes[dlg.node] ?? null
}

export function nodeText(n: DNode) {
  return typeof n.t === 'function' ? n.t() : n.t
}

export const npcName = (id: string) => NPCS[id]?.name ?? id
