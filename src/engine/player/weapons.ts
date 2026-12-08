// Совместимая точка входа. Реализация разнесена по профильным модулям.
export { currentWeapon, magOf } from './weapons/current'
export { meleeHit, tryFire } from './weapons/firing'
export { throwGrenade } from './weapons/grenade'
export { reload } from './weapons/reload'
export { cycleWeapon, quickSlot, setTactical } from './weapons/selection'
export { AIM_PARTS, PART_DIFF, tacticalTarget } from './weapons/targeting'
export { VM_TUNE, ensureVM, flashMuzzle, flashT, initViewModel, updateViewModel, vm, vmPos, vmRoot } from './weapons/view-model'
