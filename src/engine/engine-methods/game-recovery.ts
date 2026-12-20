import { G } from '../../game/store'
import { GAME_RECOVERY_SLOT, setGameRecoveryActive, writeEmergencyGameSave } from '../saves/session-recovery'
import type { Engine } from '../engine'

export function checkpointGameSession(this: Engine): void {
  const state = G()
  if (state.screen !== 'game' || state.flags.editor_level_preview === true) return
  this.gameRecoverySaveT = 0
  setGameRecoveryActive(true)
  try {
    writeEmergencyGameSave(this.snapshot(), 'Восстановление игровой сессии')
  } catch (error) {
    state.note(`Не удалось записать аварийное восстановление: ${error instanceof Error ? error.message : 'ошибка хранилища'}`, 'bad')
  }
  void this.saveGame(GAME_RECOVERY_SLOT)
}

export function writeEmergencyGameCheckpoint(this: Engine): void {
  const state = G()
  if (state.screen !== 'game' || state.flags.editor_level_preview === true) return
  try { writeEmergencyGameSave(this.snapshot(), 'Аварийная копия игровой сессии') }
  catch (error) {
    state.note(`Не удалось сохранить checkpoint перед выходом: ${error instanceof Error ? error.message : 'ошибка хранилища'}`, 'bad')
  }
}
