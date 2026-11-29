import { mineSectionAt } from '../subsurface/layout'
import { G } from '../../game/store'
import { X } from '../ctx'
import type { Engine } from '../engine'
import { writeSave } from '../saves'
import { siteAt } from '../terrain'
export async function EngineSaveGame(this: Engine, slot: string): Promise<boolean> {
  const s = G()
  if (s.screen !== 'game' || s.gameOver) return false
  const site = siteAt(X.player.pos.x, X.player.pos.z)
  const underground = mineSectionAt(X.player.pos.x, X.player.pos.y, X.player.pos.z)
  const label = `${underground ? 'Карбонатная штольня' : site && Math.hypot(X.player.pos.x - site.x, X.player.pos.z - site.z) < site.r + 20 ? site.name : 'Пустошь'} · ур. ${s.character.level} · ${Math.round(s.time % 24)}ч`
  try {
    await writeSave(slot, this.snapshot(), label)
    if (slot !== 'auto') s.note('Игра сохранена', 'good')
    return true
  } catch {
    s.note('Ошибка сохранения', 'bad')
    return false
  }
}
