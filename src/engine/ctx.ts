// Совместимая точка входа. Реализация разнесена по профильным модулям.
export { flashLight } from './ctx/flash'
export { makeNoise } from './ctx/noise'
export { sparks, updateFx } from './ctx/particles'
export { V3, X } from './ctx/state'
export { type Ctx, type Interactable, type PlayerState, type Projectile, type Prop } from './ctx/types'
