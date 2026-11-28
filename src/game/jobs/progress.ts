import { adjustRep, count, flag, gainXp, removeItem, setFlag } from '../logic'
import { G, useGame } from '../store'
import { type JobDef } from './types'

/** Состояние доски: принятые заказы (id → база прогресса) */
export function jobState(): Record<string, number> {
  return (G().flags.jobs as Record<string, number> | undefined) ?? {}
}

export function acceptJob(def: JobDef) {
  const st = jobState()
  if (st[def.id] !== undefined) return
  const base = def.kind === 'hunt' ? G().stats.kills : 0
  useGame.setState((s) => ({ flags: { ...s.flags, jobs: { ...st, [def.id]: base } } }))
  G().note(`Заказ принят: ${def.title}`, 'good')
}

export function jobProgress(def: JobDef): number {
  const base = jobState()[def.id]
  if (base === undefined) return 0
  if (def.kind === 'hunt') return Math.min(def.need, Math.max(0, G().stats.kills - base))
  if (def.kind === 'gather') return Math.min(def.need, count(def.target))
  return isScouted(def.target) ? 1 : 0
}

export function isScouted(target: string): boolean {
  return !!flag('scouted:' + target)
}

/** Отметка «я был здесь» — вызывается при взаимодействии с сайтом нужного типа */
export function markScouted(type: string) {
  if (['relay', 'raidcamp', 'hamlet', 'ruin', 'camp', 'bunker', 'outpost', 'lab'].includes(type)) setFlag('scouted:' + type)
}

export function canClaim(def: JobDef): boolean {
  return jobState()[def.id] !== undefined && jobProgress(def) >= def.need
}

export function claimJob(def: JobDef) {
  if (!canClaim(def)) return
  if (def.kind === 'gather') {
    if (count(def.target) < def.need) return
    removeItem(def.target, def.need)
  }
  const st = { ...jobState() }
  delete st[def.id]
  useGame.setState((s) => ({ money: s.money + def.pay, flags: { ...s.flags, jobs: st } }))
  gainXp(def.xp)
  adjustRep(def.repFaction, def.rep)
  G().note(`Заказ выполнен: ${def.title} (+${def.pay} кр., +${def.xp} XP)`, 'good')
}
