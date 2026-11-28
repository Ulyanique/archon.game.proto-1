// Совместимая точка входа. Реализация разнесена по профильным модулям.
import { addItem, flag, hasItem } from '../game/logic'
export { Actor } from './actors/actor'
export { dangerTier } from './actors/difficulty'
export { removeActorsOfChunk, removeCompanion, spawnCompanion, spawnEnemy, spawnNpc } from './actors/spawning'
export { addItem, flag, hasItem }
