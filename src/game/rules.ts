// Совместимая точка входа. Реализация разнесена по профильным модулям.

export { SPECIAL_INFO, ZERO_SPECIAL, type Special, type SpecialKey } from './rules/attributes'
export { ARCHETYPES, BACKGROUNDS, type Character } from './rules/character'
export { checkChance, rollCheck, type Check, type CheckResult } from './rules/checks'
export { PART_MULT, PART_NAMES, calcDamage, type BodyPart } from './rules/damage'
export { derived, type Derived } from './rules/derived'
export { FACTIONS } from './rules/factions'
export { PERKS, type Perk } from './rules/perks'
export { priceOf } from './rules/prices'
export { MAX_LEVEL, XP_CURVE, levelFromXp, xpForLevel } from './rules/progression'
export { SKILLS, SKILL_CAP, skillBase, skillValue, type SkillId } from './rules/skills'
export { fmtTime } from './rules/time'
