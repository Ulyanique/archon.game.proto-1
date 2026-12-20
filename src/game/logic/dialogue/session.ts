import { G, useGame } from '../../store'
import { DIALOGUES, NPCS, type AuthoredDialogue, type Dialogue, type DNode } from '../../story'
import { bus } from '../bus'
import { applyEffects } from '../effects'

export function openDialogue(npc: string, node?: string, display?: { name?: string; role?: string }) {
  const d = DIALOGUES[npc]
  if (!d) return
  const start = node ?? d.entry()
  useGame.setState({ dialogue: { npc, node: start, ...(display?.name ? { displayName: display.name } : {}), ...(display?.role ? { displayRole: display.role } : {}) }, menu: null })
  applyEffects(d.nodes[start]?.eff)
  bus.emit('dialogueOpen', npc)
}

function compileAuthoredDialogue(graph: AuthoredDialogue, speaker: string): Dialogue {
  return {
    entry: () => graph.entry,
    nodes: Object.fromEntries(Object.entries(graph.nodes).map(([id, authored]) => [id, {
      t: authored.text,
      who: authored.speaker || speaker,
      c: authored.choices.map((choice) => ({
        text: choice.text,
        ...(choice.next ? { next: choice.next } : {}),
        ...(choice.partial ? { partial: choice.partial } : {}),
        ...(choice.fail ? { fail: choice.fail } : {}),
        ...(choice.end ? { end: true } : {}),
        ...(choice.check ? { check: { skill: choice.check.skill, diff: choice.check.difficulty, id: choice.check.id } } : {}),
        ...([choice.requiresFlag || choice.requiresItem || choice.requiresSkill || choice.requiresQuest || choice.requiresMoney !== undefined].some(Boolean) ? { if: {
          ...(choice.requiresFlag ? { flag: choice.requiresFlag } : {}),
          ...(choice.requiresItem ? { item: choice.requiresItem } : {}),
          ...(choice.requiresSkill ? { skill: [choice.requiresSkill.skill, choice.requiresSkill.level] as [typeof choice.requiresSkill.skill, number] } : {}),
          ...(choice.requiresQuest ? { q: [choice.requiresQuest.id, choice.requiresQuest.stage] as [string, string] } : {}),
          ...(choice.requiresMoney !== undefined ? { money: choice.requiresMoney } : {}),
        } } : {}),
        ...((choice.effects?.length || choice.setFlag) ? { eff: [...(choice.effects ?? []), ...(choice.setFlag ? [{ t: 'flag' as const, k: choice.setFlag, v: true }] : [])] } : {}),
        ...(choice.partialEffects?.length ? { effPartial: choice.partialEffects } : {}),
        ...(choice.failEffects?.length ? { effFail: choice.failEffects } : {}),
      })),
    }])) as Dialogue['nodes'],
  }
}

export function openAuthoredDialogue(npc: string, authored: AuthoredDialogue, speaker = NPCS[npc]?.name ?? npc, role?: string) {
  if (!authored?.nodes?.[authored.entry]) return
  const customGraph = compileAuthoredDialogue(authored, speaker)
  const start = customGraph.entry()
  useGame.setState({ dialogue: { npc, node: start, customGraph, displayName: speaker, ...(role ? { displayRole: role } : {}) }, menu: null })
  applyEffects(customGraph.nodes[start]?.eff)
  bus.emit('dialogueOpen', npc)
}

export function openCustomDialogue(npc: string, speaker: string, text: string, role?: string) {
  useGame.setState({ dialogue: { npc, node: '__custom', custom: { speaker, text }, ...(role ? { displayRole: role } : {}) }, menu: null })
  bus.emit('dialogueOpen', npc)
}

export function closeDialogue() {
  useGame.setState({ dialogue: null })
  bus.emit('dialogueClose')
}

export function dialogueForState(): Dialogue | undefined {
  const dlg = G().dialogue
  if (!dlg) return undefined
  return dlg.customGraph ?? DIALOGUES[dlg.npc]
}

export function currentNode(): DNode | null {
  const dlg = G().dialogue
  if (!dlg) return null
  if (dlg.custom) return { t: dlg.custom.text, c: [], who: dlg.custom.speaker }
  return dialogueForState()?.nodes[dlg.node] ?? null
}

export function nodeText(n: DNode) {
  return typeof n.t === 'function' ? n.t() : n.t
}

export const npcName = (id: string) => NPCS[id]?.name ?? id
