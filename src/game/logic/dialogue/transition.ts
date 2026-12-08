import { rollCheck, SKILLS } from '../../rules'
import { G, useGame } from '../../store'
import { DIALOGUES, NPCS } from '../../story'
import { applyEffects } from '../effects'
import { setFlag } from '../flags'
import { gainXp } from '../progression'
import { extraSkill } from '../skills'

import { closeDialogue, nodeText } from './session'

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
