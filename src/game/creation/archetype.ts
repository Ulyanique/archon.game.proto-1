import { ARCHETYPES, type Character } from '../rules'

export function withArchetype(ch: Character, id: string): Character {
  const arc = ARCHETYPES.find((a) => a.id === id)
  return arc ? { ...ch, archetype: arc.id, special: { ...arc.special }, tagged: [...arc.tagged] } : ch
}
