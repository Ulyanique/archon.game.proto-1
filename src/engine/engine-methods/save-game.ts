import { isPlayerInHome } from '../../game/home'
import { mineSectionAt } from '../subsurface/layout'
import { G } from '../../game/store'
import { X } from '../ctx'
import type { Engine } from '../engine'
import { writeSave } from '../saves'
import { SaveQuotaError } from '../saves/storage'
import { siteAt } from '../terrain'
export async function EngineSaveGame(this: Engine, slot: string): Promise<boolean> {
  const s = G()
  if (s.screen !== 'game' || s.gameOver) return false
  // Слоты хранят открытый мир. Запись из авторской сцены затёрла бы его прогресс.
  if (s.flags.editor_level_preview === true) {
    if (slot !== 'auto') s.note('В авторской сцене прогресс пока не сохраняется', 'warn')
    return false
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
    await writeSave(slot, this.snapshot(), label)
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
