import { isPlayerInHome } from '../../game/home'
import { G } from '../../game/store'
import { X } from '../ctx'
import type { Engine } from '../engine'
import { sceneRecoverySlotKey, sceneSlotKey, setSceneRecoveryActive } from '../scene/save-state'
import { parseSceneSlotKey } from '../scene/save-state'
import { writeSave } from '../saves'
import { GAME_RECOVERY_SLOT, setGameRecoveryActive } from '../saves/session-recovery'
import { SaveQuotaError } from '../saves/storage'
import { mineSectionAt } from '../subsurface/layout'
import { siteAt } from '../terrain'
export async function EngineSaveGame(this: Engine, slot: string): Promise<boolean> {
  const s = G()
  if (s.screen !== 'game' || s.gameOver) return false
  // Авторская сцена сохраняется в собственное пространство слотов scene:<id>:<slot>,
  // не затрагивая слоты открытого мира. В предпросмотре студии (embedded) слоты защищены.
  if (s.flags.editor_level_preview === true) {
    if (!this.sceneRuntime) {
      if (slot !== 'auto') s.note('В авторской сцене прогресс пока не сохраняется', 'warn')
      return false
    }
    if (this.embedded) {
      if (slot !== 'auto') s.note('В режиме предпросмотра студии сохраните сцену в редакторе; слоты игры защищены', 'warn')
      return false
    }
    const scene = this.sceneRuntime.document
    const isRecovery = slot === GAME_RECOVERY_SLOT
    const targetSlot = isRecovery ? sceneRecoverySlotKey(scene.id) : sceneSlotKey(scene.id, slot)
    const label = isRecovery
      ? `Сцена «${scene.name}» · контрольная точка`
      : `${scene.name} · ${slot === 'auto' ? 'авто' : `слот ${slot.replace('slot', '')}`} · ур. ${s.character.level} · ${Math.round(s.time % 24)}ч`
    try {
      await writeSave(targetSlot, this.snapshot(false), label)
      if (isRecovery) setSceneRecoveryActive(scene.id, scene.name)
      else {
        setSceneRecoveryActive(scene.id, scene.name)
        if (slot !== 'auto') s.note(`Сцена «${scene.name}» сохранена`, 'good')
      }
      return true
    } catch (err) {
      if (slot !== 'auto') s.note(err instanceof SaveQuotaError ? 'Хранилище переполнено — удалите старые сохранения' : 'Ошибка сохранения сцены', 'bad')
      return false
    }
  }
  if (slot === GAME_RECOVERY_SLOT) {
    setGameRecoveryActive(true)
    try {
      await writeSave(GAME_RECOVERY_SLOT, this.snapshot(false), 'Восстановление игровой сессии')
      return true
    } catch {
      return false
    }
  }
  const site = siteAt(X.player.pos.x, X.player.pos.z)
  const underground = mineSectionAt(X.player.pos.x, X.player.pos.y, X.player.pos.z)
  const inHome = isPlayerInHome(X.player.pos.x, X.player.pos.y - 0.9, X.player.pos.z)
  const place = underground
    ? 'Карбонатная штольня'
    : inHome
      ? 'Приёмная-9 · дом'
      : site && Math.hypot(X.player.pos.x - site.x, X.player.pos.z - site.z) < site.r + 20
        ? site.name
        : 'Пустошь'
  const label = `${place} · ур. ${s.character.level} · ${Math.round(s.time % 24)}ч`
  try {
    await writeSave(slot, this.snapshot(false), label)
    if (slot !== 'auto') s.note('Игра сохранена', 'good')
    return true
  } catch (err) {
    if (err instanceof SaveQuotaError) {
      s.note('Хранилище переполнено — удалите старые сохранения', 'bad')
    } else {
      s.note('Ошибка сохранения', 'bad')
    }
    return false
  }
}
export { parseSceneSlotKey }
