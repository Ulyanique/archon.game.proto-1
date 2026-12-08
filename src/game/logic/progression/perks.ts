import { PERKS, SKILLS, skillValue, type Perk } from '../../rules'
import { G, useGame } from '../../store'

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
