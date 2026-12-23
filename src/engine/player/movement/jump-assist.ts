export const JUMP_COYOTE_SECONDS = 0.1
export const JUMP_BUFFER_SECONDS = 0.12

export interface JumpAssistState {
  jumpCoyoteTime: number
  jumpBufferTime: number
}

/** Track a short grace window after leaving the ground and a buffered jump input. */
export function advanceJumpAssist(
  state: JumpAssistState,
  grounded: boolean,
  jumpRequested: boolean,
  dt: number,
  canJump = true,
) {
  const elapsed = Number.isFinite(dt) && dt > 0 ? dt : 0
  state.jumpCoyoteTime = grounded
    ? JUMP_COYOTE_SECONDS
    : Math.max(0, state.jumpCoyoteTime - elapsed)
  state.jumpBufferTime = jumpRequested
    ? JUMP_BUFFER_SECONDS
    : Math.max(0, state.jumpBufferTime - elapsed)

  if (!canJump || state.jumpCoyoteTime <= 0 || state.jumpBufferTime <= 0) return false
  state.jumpCoyoteTime = 0
  state.jumpBufferTime = 0
  return true
}

export function resetJumpAssist(state: JumpAssistState) {
  state.jumpCoyoteTime = 0
  state.jumpBufferTime = 0
}
