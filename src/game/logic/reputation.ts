import { FACTIONS } from '../rules'
import { G, useGame } from '../store'
import { bus } from './bus'

export function adjustRep(f: string, n: number) {
  const s = G()
  const cur = s.rep[f] ?? 0
  const nv = Math.max(-100, Math.min(100, cur + n))
  useGame.setState({ rep: { ...s.rep, [f]: nv } })
  const name = FACTIONS.find((x) => x.id === f)?.name ?? f
  s.note(`${name}: ${n > 0 ? '+' : ''}${n} (репутация ${nv})`, n > 0 ? 'good' : 'bad')
  bus.emit('rep', f, nv)
}

export function adjustApproval(n: number) {
  const s = G()
  if (!s.companion.active) return
  const a = Math.max(-100, Math.min(100, s.companion.approval + n))
  useGame.setState({ companion: { ...s.companion, approval: a } })
  s.note(`Кира ${n > 0 ? 'одобряет' : 'не одобряет'} (${n > 0 ? '+' : ''}${n})`, n > 0 ? 'good' : 'bad')
  if (a <= -60) {
    useGame.setState({ companion: { ...G().companion, active: false, present: false } })
    G().note('Кира уходит: «С меня хватит».', 'bad')
    bus.emit('companion_leave')
  }
}
