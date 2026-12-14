import './stubs'
import assert from 'node:assert/strict'
import { Actor } from '../src/engine/actors/actor'

const actor = new Actor()
assert.equal(actor.canShoot, false, 'initial firing cooldown prevents a shot')
actor.fireCd = 0
assert.equal(actor.canShoot, true, 'expired cooldown allows a shot')
actor.reloadT = 1.6
assert.equal(actor.canShoot, false, 'reload animation is an actual firing lockout')
actor.reloadT = 0.01
assert.equal(actor.canShoot, false, 'remaining reload time still blocks firing')
actor.reloadT = 0
assert.equal(actor.canShoot, true, 'fire resumes as soon as reload completes')
actor.fireCd = Number.NaN
assert.equal(actor.canShoot, false, 'invalid cooldown fails closed')

console.log('actor fire gate ok')
