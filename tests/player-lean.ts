import assert from 'node:assert/strict'
import { advanceLean, LEAN_CLEARANCE, LEAN_MAX_OFFSET, LEAN_MAX_ROLL, leanInput, resolveLeanPose } from '../src/engine/player/lean'

assert.equal(leanInput(false, false), 0)
assert.equal(leanInput(true, false), -1)
assert.equal(leanInput(false, true), 1)
assert.equal(leanInput(true, true), 0, 'opposing lean keys cancel')

const leaned = advanceLean(0, 1, 1 / 60)
assert.ok(leaned > 0 && leaned < 1, 'lean eases toward the requested side')
assert.ok(advanceLean(leaned, 1, 1 / 60) > leaned, 'lean continues smoothly toward its target')
assert.ok(advanceLean(1, 0, 1 / 60) < 1, 'lean smoothly returns to neutral')
assert.equal(advanceLean(0.5, -1, 0), 0.5, 'zero dt does not move the lean state')
assert.equal(advanceLean(Number.NaN, Number.NaN, 1 / 60), 0, 'invalid values cannot poison camera state')

const openRight = resolveLeanPose(1, null)
assert.deepEqual(openRight, { offset: LEAN_MAX_OFFSET, roll: -LEAN_MAX_ROLL })
assert.deepEqual(resolveLeanPose(-1, null), { offset: -LEAN_MAX_OFFSET, roll: LEAN_MAX_ROLL }, 'left lean is symmetric')
assert.deepEqual(resolveLeanPose(1, LEAN_CLEARANCE), { offset: 0, roll: 0 }, 'a wall inside the clearance radius fully blocks lean')
const closeWall = resolveLeanPose(1, LEAN_CLEARANCE + 0.08)
assert.ok(Math.abs(closeWall.offset - 0.08) < 1e-9, 'camera offset is clamped before a wall')
assert.equal(resolveLeanPose(1, null, false).roll, 0, 'reduced-motion mode disables lean roll')
assert.equal(resolveLeanPose(Number.NaN, Number.NaN).offset, 0, 'invalid input resolves to a safe neutral pose')

console.log('player lean input, easing and obstruction clamping passed')
