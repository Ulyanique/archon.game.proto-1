import { checkChance, SKILLS } from '../../rules'
import { G } from '../../store'
import { type Choice } from '../../story'
import { evalCond } from '../conditions'
import { extraSkill } from '../skills'

import { reqLabel } from './requirements'
import { currentNode } from './session'

export interface ChoiceView {
  idx: number
  choice: Choice
  label: string
  disabled: boolean
  tag?: string
  /** видна, но недоступна: чего не хватает */ req?: string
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
