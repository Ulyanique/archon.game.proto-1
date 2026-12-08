import { derived, levelFromXp, xpForLevel } from '../../rules'
import { G, useGame } from '../../store'
import { bus } from '../bus'

export function gainXp(n: number, silent = false) {
  if (n <= 0) return
  const s = G()
  const mult = 1
  const xp = s.character.xp + Math.round(n * mult)
  let ch = { ...s.character, xp }
  if (!silent) s.note(`+${Math.round(n * mult)} опыта`, 'xp')
  const lvl = levelFromXp(xp)
  while (ch.level < lvl) {
    ch = { ...ch, level: ch.level + 1 }
    const d = derived(ch)
    ch.skillPoints += d.skillPointsPerLevel
    if (ch.level % 2 === 0) ch.perkPoints += 1
    s.note(`Уровень ${ch.level}! Доступны очки навыков${ch.level % 2 === 0 ? ' и перк' : ''}`, 'good')
    bus.emit('levelup')
  }
  useGame.setState({ character: ch })
  if (lvl > s.character.level) useGame.setState((st) => ({ hp: Math.min(derived(ch).hpMax, st.hp + 20) }))
}

export function nextLevelXp() {
  return xpForLevel(G().character.level)
}
