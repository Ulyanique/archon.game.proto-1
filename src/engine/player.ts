// Совместимая точка входа. Реализация разнесена по профильным модулям.
import { gainXp } from '../game/logic'
export { camForward, createPlayer, CROUCH_H, eyeOffset, STAND_H } from './player/body'
export { releaseHeld, tryGrab } from './player/grabbing'
export { down, Input, pollGamepad } from './player/input'
export { Carry, lookUpdate, stepPlayer } from './player/movement'
export {
  currentWeapon,
  cycleWeapon,
  initViewModel,
  magOf,
  quickSlot,
  reload,
  setTactical,
  tacticalTarget,
  throwGrenade,
  tryFire,
  updateViewModel,
  VM_TUNE,
} from './player/weapons'
export { gainXp }
