import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Actor } from '../src/engine/actors/actor'
import { MELEE_WINDUP_SECONDS, tickMeleeWindup } from '../src/engine/actors/melee-windup'
import { renderBeastPose } from '../src/engine/actors/actor-methods/render/beast'
import { renderHumanoidPose } from '../src/engine/actors/actor-methods/render/humanoid'
import { hound, humanoid } from '../src/engine/models'

const start = tickMeleeWindup(0, 1 / 60, true)
assert.deepEqual(start, { remaining: 0, strike: false, cancelled: false }, 'idle stays idle until AI commits a swing')
const halfway = tickMeleeWindup(MELEE_WINDUP_SECONDS, MELEE_WINDUP_SECONDS / 2, true)
assert.equal(halfway.strike, false, 'no damage event before the tell finishes')
assert.equal(halfway.cancelled, false)
assert.ok(Math.abs(halfway.remaining - MELEE_WINDUP_SECONDS / 2) < 1e-9)
const strike = tickMeleeWindup(halfway.remaining, MELEE_WINDUP_SECONDS / 2, true)
assert.deepEqual(strike, { remaining: 0, strike: true, cancelled: false }, 'swing resolves at end of its warning')
const dodge = tickMeleeWindup(MELEE_WINDUP_SECONDS / 2, 1 / 60, false)
assert.deepEqual(dodge, { remaining: 0, strike: false, cancelled: true }, 'leaving attack range dodges and cancels the swing')
assert.equal(tickMeleeWindup(MELEE_WINDUP_SECONDS, -1, true).remaining, MELEE_WINDUP_SECONDS, 'negative dt does not advance the warning')

const humanArms = (windup: number) => {
  const actor = new Actor()
  const model = humanoid({ color: '#78614a', accent: '#99aa88', skin: '#c3a184' })
  actor.kind = 'enemy'
  actor.model = model
  actor.group = model.group
  actor.state = 'engage'
  actor.meleeWindup = windup
  renderHumanoidPose.call(actor, model, actor.anim.pose(), 'aim', true, 0, 1 / 60)
  return model.arms[0].rotation.x
}
assert.ok(humanArms(MELEE_WINDUP_SECONDS) < humanArms(0) - 0.6, 'humanoid raises an arm during its warning')

const beast = new Actor()
const beastModel = hound('#78614a', '#99aa88')
beast.model = beastModel
beast.group = beastModel.group
beast.meleeWindup = MELEE_WINDUP_SECONDS
renderBeastPose.call(beast, beastModel)
assert.ok(beast.group.rotation.x > 0.2, 'beast visibly braces before the swing')

console.log('melee windup ok')
