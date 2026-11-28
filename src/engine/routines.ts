// Совместимая точка входа. Реализация разнесена по профильным модулям.
export { HUB_ROUTINES } from './routines/schedule'
export { type RoutineAction, type RoutineDef, type RoutineStop, type RoutineWalker } from './routines/types'
export { NpcRoutine, routineFor } from './routines/walker'
