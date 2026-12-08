// Совместимая точка входа. Реализация разнесена по профильным модулям.
export { makeCorpse } from './combat/corpse'
export { damagePlayer } from './combat/damage'
export { explode } from './combat/explosion'
export { impulseProp } from './combat/impulse'
export { fireProjectile, stepProjectiles } from './combat/projectiles'
export { dropLoot, onKill } from './combat/rewards'
