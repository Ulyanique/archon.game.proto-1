// Совместимая точка входа. Реализация разнесена по профильным модулям.
export { navReset, navStats } from './navgrid/chunks'
export { NAV_CELL } from './navgrid/config'
export { findNavPath } from './navgrid/pathfinding'
export { isWalkable, navLineClear } from './navgrid/walkability'
