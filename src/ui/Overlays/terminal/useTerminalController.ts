import { useEffect, useState } from 'react'
import { engine } from '../../../engine/engine'
import { applyEffects, extraSkill, setFlag, skillNow } from '../../../game/logic'
import { rollCheck, SKILLS } from '../../../game/rules'
import { useGame } from '../../../game/store'
import { type TermDef, type TermEntry } from '../../../game/story'
import { getTerm } from '../hacking'
export function useTerminalController() {
  const id = useGame((s) => s.terminal!.id)
  const custom = useGame((s) => s.terminal!.custom)

  const hacked = useGame((s) => s.hacked)

  const s = useGame()

  const def = getTerm(id, custom)

  const [sel, setSel] = useState<string | null>(def.entries[0]?.id ?? null)
  useEffect(() => setSel(def.entries[0]?.id ?? null), [id, custom])

  const needHack = def.hack && !hacked[id]

  const entry = def.entries.find((e) => e.id === sel)

  const unlocked = (e: TermEntry) =>
    !e.need || skillNow(e.need[0]) >= e.need[1] || skillNow('science') >= e.need[1] + 10 || skillNow('hacking') >= e.need[1] + 10

  const open = (e: TermEntry) => {
    setSel(e.id)
    if (unlocked(e) && e.eff && !s.flags['read:' + id + ':' + e.id]) {
      setFlag('read:' + id + ':' + e.id, true)
      applyEffects(e.eff)
    }
  }

  const runAction = (a: NonNullable<TermDef['actions']>[number]) => {
    if (a.check) {
      const r = rollCheck(s.character, a.check.skill, a.check.diff, extraSkill(a.check.skill))
      s.note(
        `${SKILLS.find((k) => k.id === a.check!.skill)!.name} (${a.check.diff}): ${r.total} — ${r.result === 'success' ? 'успех' : r.result === 'partial' ? 'частично' : 'провал'}`,
        r.result === 'success' ? 'good' : 'bad',
      )
      if (r.result !== 'success') return
    }
    applyEffects(a.eff)
    if (a.msg) s.note(a.msg, 'good')
    if (a.eff.some((e) => e.t === 'terminal')) return
    if (a.eff.some((e) => e.t === 'flag' && e.k === 'archive_open')) engine.closeUI()
  }
  return { id, hacked, s, def, sel, setSel, needHack, entry, unlocked, open, runAction }
}
export type TerminalControllerState = ReturnType<typeof useTerminalController>
