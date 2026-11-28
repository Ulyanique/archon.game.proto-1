import { derived, levelFromXp, PERKS, SKILLS, skillValue, xpForLevel, type Perk, type SkillId } from '../rules'
import { G, useGame } from '../store'
import { bus } from './bus'

// ───── прогресс ─────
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

export function spendSkill(id: SkillId) {
  const s = G()
  const ch = s.character
  if (ch.skillPoints < 1 || skillValue(ch, id) >= 100) return
  useGame.setState({
    character: {
      ...ch,
      skillPoints: ch.skillPoints - 1,
      invested: { ...ch.invested, [id]: (ch.invested[id] ?? 0) + (ch.tagged.includes(id) ? 2 : 1) },
    },
  })
}

export function perkAvailable(p: Perk): string | null {
  const ch = G().character
  if (ch.perks.includes(p.id)) return 'Получен'
  if (ch.level < p.level) return `Уровень ${p.level}`
  if (p.special && ch.special[p.special[0]] < p.special[1]) return `${p.special[0]} ≥ ${p.special[1]}`
  if (p.skill && skillValue(ch, p.skill[0]) < p.skill[1]) return `${SKILLS.find((k) => k.id === p.skill![0])!.name} ≥ ${p.skill[1]}`
  if (ch.perkPoints < 1) return 'Нет очков перков'
  return null
}

export function takePerk(id: string) {
  const p = PERKS.find((x) => x.id === id)!
  if (perkAvailable(p)) return
  const ch = G().character
  useGame.setState({ character: { ...ch, perks: [...ch.perks, id], perkPoints: ch.perkPoints - 1 } })
  G().note(`Перк получен: ${p.name}`, 'good')
}

export const hasPerk = (id: string) => G().character.perks.includes(id)
