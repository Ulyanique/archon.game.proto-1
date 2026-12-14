import { ARCHETYPES, BACKGROUNDS, type Character } from '../rules'

/** Default balanced fighter/courier profile used to bypass character creation at new-game start. */
export function standardCharacter(): Character {
  const archetype = ARCHETYPES.find((item) => item.id === 'fighter')!
  return {
    name: 'Безымянный',
    gender: 'x',
    look: 0,
    archetype: archetype.id,
    background: BACKGROUNDS[0].id,
    special: { ...archetype.special },
    invested: {},
    tagged: [...archetype.tagged],
    level: 1,
    xp: 0,
    skillPoints: 0,
    perkPoints: 0,
    perks: [],
  }
}
