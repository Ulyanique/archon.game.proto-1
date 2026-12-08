import type { GameState } from './store'

type SessionState = Pick<GameState, 'screen' | 'locked' | 'paused' | 'menu' | 'dialogue' | 'terminal' | 'shop' | 'jobsOpen' | 'gameOver'> & {
  homeUi?: GameState['homeUi']
}
export const worldPaused = (s: SessionState) =>
  !!(!s.locked || s.paused || s.menu || s.dialogue || s.terminal || s.shop || s.jobsOpen || s.homeUi)
export const needsPointerCapture = (s: SessionState) =>
  s.screen === 'game' &&
  !s.locked &&
  !s.paused &&
  !s.menu &&
  !s.dialogue &&
  !s.terminal &&
  !s.shop &&
  !s.jobsOpen &&
  !s.homeUi &&
  !s.gameOver
