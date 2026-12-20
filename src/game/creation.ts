// Совместимая точка входа. Реализация разнесена по профильным модулям.
export { standardCharacter } from './creation/default-character'
export { withArchetype } from './creation/archetype'
export { startingKit } from './creation/equipment'
export { canCreate, creationPoints } from './creation/validation'
