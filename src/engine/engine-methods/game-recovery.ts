import { G } from '../../game/store'
import type { Engine } from '../engine'
import { sceneRecoverySlotKey, setSceneRecoveryActive } from '../scene/save-state'
import {
  GAME_RECOVERY_SLOT,
  setGameRecoveryActive,
  writeEmergencyGameSave,
  writeEmergencySceneSave,
} from '../saves/session-recovery'

export function checkpointGameSession(this: Engine): void {
  const state = G()
  if (state.screen !== 'game' || state.gameOver) return
  if (state.flags.editor_level_preview === true) {
    if (!this.sceneRuntime || this.embedded) return
    this.gameRecoverySaveT = 0
    const scene = this.sceneRuntime.document
    setSceneRecoveryActive(scene.id, scene.name)
    try {
      writeEmergencySceneSave(scene.id, this.snapshot(true), `Сцена «${scene.name}» · восстановление сессии`)
    } catch {
      try {
        writeEmergencySceneSave(scene.id, this.snapshot(false), `Сцена «${scene.name}» · восстановление сессии`)
      } catch (error) {
        state.note(`Не удалось записать аварийное восстановление сцены: ${error instanceof Error ? error.message : 'ошибка хранилища'}`, 'bad')
      }
    }
    void this.saveGame(GAME_RECOVERY_SLOT)
    return
  }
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
  if (state.screen !== 'game' || state.gameOver) return
  if (state.flags.editor_level_preview === true) {
    if (!this.sceneRuntime || this.embedded) return
    const scene = this.sceneRuntime.document
    setSceneRecoveryActive(scene.id, scene.name)
    try {
      writeEmergencySceneSave(scene.id, this.snapshot(true), `Сцена «${scene.name}» · аварийная копия`)
    } catch {
      try {
        writeEmergencySceneSave(scene.id, this.snapshot(false), `Сцена «${scene.name}» · аварийная копия`)
      } catch (error) {
        state.note(`Не удалось сохранить checkpoint сцены перед выходом: ${error instanceof Error ? error.message : 'ошибка хранилища'}`, 'bad')
      }
    }
    return
  }
  try { writeEmergencyGameSave(this.snapshot(), 'Аварийная копия игровой сессии') }
  catch (error) {
    state.note(`Не удалось сохранить checkpoint перед выходом: ${error instanceof Error ? error.message : 'ошибка хранилища'}`, 'bad')
  }
}
export { sceneRecoverySlotKey }
