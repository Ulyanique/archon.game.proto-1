// Совместимая точка входа. Реализация разнесена по профильным модулям.
import { removeItem } from '../game/logic'
export { spawnHomeFixtures } from './home/fixtures'
export { updateDoors } from './interact/doors'
export { updateLifts } from './interact/lifts'
export { removeProp, renderProps, spawnDrop, spawnProp, stepPropLogic, syncProps } from './interact/props'
export { updateSecrets } from './interact/secrets'
export { despawnChunk, spawnSpec } from './interact/spawning'
export { updateTerminalsGlow } from './interact/terminals'
export { removeItem }
