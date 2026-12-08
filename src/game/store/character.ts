import { ARCHETYPES, BACKGROUNDS, type Character } from '../rules'

export const newCharacter = (): Character => ({
  name: 'Безымянный',
  gender: 'x',
  look: 0,
  archetype: 'custom',
  background: BACKGROUNDS[0].id,
  special: { ...ARCHETYPES[4].special },
  invested: {},
  tagged: [],
  level: 1,
  xp: 0,
  skillPoints: 0,
  perkPoints: 0,
  perks: [],
})
