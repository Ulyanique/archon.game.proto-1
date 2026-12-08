import { ARCHETYPES, type Character } from '../rules'

export const creationPoints = (ch: Character) => 40 - Object.values(ch.special).reduce((a, b) => a + b, 0)

export function canCreate(ch: Character): boolean {
  return (
    ARCHETYPES.some((a) => a.id === ch.archetype) &&
    Object.values(ch.special).every((n) => Number.isInteger(n) && n >= 1 && n <= 10) &&
    (ch.archetype !== 'custom' || creationPoints(ch) === 0) &&
    ch.tagged.length <= 3 &&
    new Set(ch.tagged).size === ch.tagged.length
  )
}
