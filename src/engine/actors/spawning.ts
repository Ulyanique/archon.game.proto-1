// Совместимая точка входа: live counter и общие ресурсы не копируются.
export { removeCompanion, spawnCompanion } from './spawning/companion'
export { spawnEnemy } from './spawning/enemy'
export { counter, dims, makeActor } from './spawning/factory'
export { spawnNpc } from './spawning/npc'
export { removeActorsOfChunk } from './spawning/removal'
export { _tp, shade } from './spawning/resources'
import './spawning/events'
