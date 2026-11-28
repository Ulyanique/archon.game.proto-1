import { ITEMS } from '../data'
import { BACKGROUNDS, checkChance, FACTIONS, PERKS, rollCheck, SKILLS, SPECIAL_INFO } from '../rules'
import { G, useGame } from '../store'
import { DIALOGUES, NPCS, type Choice, type Cond, type DNode } from '../story'
import { bus } from './bus'
import { evalCond } from './conditions'
import { applyEffects } from './effects'
import { setFlag } from './flags'
import { gainXp } from './progression'
import { extraSkill } from './skills'

// ───── диалоги ─────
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

export interface ChoiceView {
  idx: number
  choice: Choice
  label: string
  disabled: boolean
  tag?: string
  /** видна, но недоступна: чего не хватает */ req?: string
}

/** Прогрессионное условие, которое стоит показать игроку серым вместо скрытия */
export function reqLabel(c: Cond): string | null {
  const parts: string[] = []
  if (c.skill) parts.push(`${SKILLS.find((k) => k.id === c.skill![0])?.name} ${c.skill[1]}`)
  if (c.sp) parts.push(`${SPECIAL_INFO.find((x) => x.key === c.sp![0])?.name ?? c.sp[0]} ${c.sp[1]}`)
  if (c.perk) parts.push(`перк «${PERKS.find((p) => p.id === c.perk)?.name}»`)
  if (c.rep) parts.push(`репутация ${FACTIONS.find((f) => f.id === c.rep![0])?.name ?? c.rep[0]} ${c.rep[1]}`)
  if (c.money) parts.push(`${c.money} кр.`)
  if (c.item) parts.push(ITEMS[c.item]?.name ?? c.item)
  if (c.bg) parts.push(`предыстория «${BACKGROUNDS.find((b) => b.id === c.bg)?.name}»`)
  if (c.companion) parts.push('компаньон')
  return parts.length ? parts.join(', ') : null
}

export function choiceViews(): ChoiceView[] {
  const n = currentNode()
  if (!n) return []
  const s = G()
  const out: ChoiceView[] = []
  n.c.forEach((c, idx) => {
    if (c.once && s.flags[c.once]) return
    if (!evalCond(c.if)) {
      // условия-«спойлеры» (флаги, этапы квестов) скрываем, а требования
      // к прокачке/деньгам/репутации показываем серым — это мотивирует расти
      const req = reqLabel(c.if ?? {})
      if (req) out.push({ idx, choice: c, label: c.text, disabled: true, req })
      return
    }
    let tag: string | undefined
    let disabled = false
    if (c.check) {
      const sk = SKILLS.find((k) => k.id === c.check!.skill)!
      const prev = s.flags['chk:' + c.check.id]
      tag = `${sk.name} ${c.check.diff} · ${checkChance(s.character, c.check.skill, c.check.diff, extraSkill(c.check.skill))}%`
      if (prev && prev !== 'success') {
        disabled = true
        tag += ' · попытка использована'
      } else if (prev === 'success') tag += ' · ✔'
    }
    out.push({ idx, choice: c, label: c.text, disabled, tag })
  })
  return out
}

export function chooseDialogue(idx: number) {
  const s = G()
  const dlg = s.dialogue
  if (!dlg) return
  const d = DIALOGUES[dlg.npc]
  const node = d.nodes[dlg.node]
  const c = node.c[idx]
  if (!c) return
  // история: реплика собеседника + наш ответ (нужно, чтобы перечитать разговор)
  const history = [
    ...(dlg.history ?? []),
    { name: node.who ?? NPCS[dlg.npc]?.name ?? dlg.npc, text: nodeText(node) },
    { name: 'Вы', text: c.text },
  ].slice(-24)
  if (c.once) setFlag(c.once)
  let result: 'success' | 'partial' | 'fail' = 'success'
  let lastCheck: string | undefined
  if (c.check) {
    const prev = s.flags['chk:' + c.check.id]
    if (prev === 'success') result = 'success'
    else if (prev) return
    else {
      const r = rollCheck(s.character, c.check.skill, c.check.diff, extraSkill(c.check.skill))
      result = r.result
      setFlag('chk:' + c.check.id, result)
      const sk = SKILLS.find((k) => k.id === c.check!.skill)!
      lastCheck = `Проверка «${sk.name}» (${c.check.diff}): ${r.total} — ${result === 'success' ? 'УСПЕХ' : result === 'partial' ? 'ЧАСТИЧНЫЙ УСПЕХ' : 'НЕУДАЧА'}`
      if (result === 'success') gainXp(15, true)
    }
  }
  if (result === 'success') applyEffects(c.eff)
  else if (result === 'partial') applyEffects(c.effPartial ?? c.eff)
  else applyEffects(c.effFail)
  // после эффектов диалог мог быть закрыт/переоткрыт
  if (G().dialogue?.npc !== dlg.npc) return
  const target = result === 'success' ? c.next : result === 'partial' ? (c.partial ?? c.next) : c.fail
  if (result === 'fail' && !c.fail) {
    useGame.setState({ dialogue: { ...dlg, lastCheck, history } })
    return
  }
  if (c.end && !target) {
    closeDialogue()
    return
  }
  if (!target) {
    closeDialogue()
    return
  }
  const nn = d.nodes[target]
  if (!nn) {
    closeDialogue()
    return
  }
  useGame.setState({ dialogue: { npc: dlg.npc, node: target, lastCheck, history } })
  applyEffects(nn.eff)
  if (c.end) closeDialogue()
}

export const npcName = (id: string) => NPCS[id]?.name ?? id
