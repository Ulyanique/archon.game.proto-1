// Совместимая точка входа. Реализация разнесена по профильным модулям.
export { navReset, navStats } from './navgrid/chunks'
export { NAV_CELL } from './navgrid/config'
export { findNavPath, findNavWaypoints, type NavWaypoint } from './navgrid/pathfinding'
export { isOnStairFlight, navLevelAt } from './navgrid/stairs'
export { isWalkable, navLineClear } from './navgrid/walkability'
