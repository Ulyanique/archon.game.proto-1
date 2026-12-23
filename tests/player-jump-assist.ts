import assert from 'node:assert/strict'
import { advanceJumpAssist, JUMP_BUFFER_SECONDS, JUMP_COYOTE_SECONDS, resetJumpAssist } from '../src/engine/player/movement/jump-assist'

function makeState() { return { jumpCoyoteTime: 0, jumpBufferTime: 0 } }

{
  const jump = makeState()
  assert.equal(advanceJumpAssist(jump, true, true, 1 / 60), true, 'a grounded jump remains immediate')
  assert.equal(jump.jumpBufferTime, 0, 'a successful jump consumes its input buffer')
}
{
  const jump = makeState()
  assert.equal(advanceJumpAssist(jump, true, false, 1 / 60), false)
  assert.equal(advanceJumpAssist(jump, false, true, 1 / 60), true, 'jump input is accepted briefly after leaving an edge')
}
{
  const jump = makeState()
  advanceJumpAssist(jump, true, false, 1 / 60)
  assert.equal(advanceJumpAssist(jump, false, false, JUMP_COYOTE_SECONDS), false)
  assert.equal(advanceJumpAssist(jump, false, true, 1 / 60), false, 'coyote time expires rather than granting an airborne jump')
}
{
  const jump = makeState()
  assert.equal(advanceJumpAssist(jump, false, true, 1 / 60), false)
  assert.equal(advanceJumpAssist(jump, true, false, 1 / 60), true, 'a jump pressed just before landing fires on landing')
}
{
  const jump = makeState()
  assert.equal(advanceJumpAssist(jump, true, true, 1 / 60, false), false, 'stamina can prevent the jump')
  assert.equal(advanceJumpAssist(jump, true, false, 1 / 60, true), true, 'a short buffered request survives a temporary jump gate')
}
{
  const jump = makeState()
  advanceJumpAssist(jump, false, true, 1 / 60)
  advanceJumpAssist(jump, false, false, JUMP_BUFFER_SECONDS)
  assert.equal(advanceJumpAssist(jump, true, false, 1 / 60), false, 'expired buffered input does not trigger later')
  jump.jumpCoyoteTime = 0.05
  jump.jumpBufferTime = 0.05
  resetJumpAssist(jump)
  assert.deepEqual(jump, { jumpCoyoteTime: 0, jumpBufferTime: 0 })
}

console.log('player coyote time and buffered jump windows passed')
