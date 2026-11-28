// Совместимая точка входа. Реализация разнесена по профильным модулям.
export { footstepSurface, surfaceForMaterial, surfaceForOwner } from './surfaces/detection'
export { footstepLayers } from './surfaces/profiles'
export { type FootstepGait, type FootstepLayer, type FootstepSurface } from './surfaces/types'
