import { resetBoat, validBoatSave } from '../vehicles/boat/runtime'
import { isSwimming } from '../water/swimming'
import { MAX_AIR } from '../water/config'
import { waterAt } from '../water/column'
import { X } from '../ctx'
import { resetBuggy } from '../vehicles/buggy'
import { G, useGame } from '../../game/store'
import type { Engine } from '../engine'
import { readSave } from '../saves'
import { checkpointGameSession } from './game-recovery'
export async function EngineLoadGame(this: Engine, slot: string): Promise<boolean> {
  const r = await readSave(slot)
  if (!r) {
    G().note('Сохранение повреждено или отсутствует', 'bad')
    return false
  }
  const d = r.data
  const patch: any = {}
  for (const k of [
    'character',
    'hp',
    'stamina',
    'ap',
    'hunger',
    'thirst',
    'rad',
    'bleeding',
    'infection',
    'inventory',
    'stash',
    'equipped',
    'quick',
    'mags',
    'cond',
    'money',
    'flags',
    'quests',
    'rep',
    'lore',
    'discovered',
    'companion',
    'time',
    'economy',
    'stats',
    'hacked',
  ])
    if (d[k] !== undefined) patch[k] = d[k]
  useGame.setState({
    ...patch,
    gameOver: false,
    tactical: false,
    dialogue: null,
    terminal: null,
    shop: null,
    jobsOpen: false,
    homeUi: null,
    menu: null,
    paused: false,
    screen: 'game',
    intro: false,
    target: null,
  })
  this.stopTitleBackdrop()
  // Загрузка из авторской сцены: сначала освобождается она, иначе два мира наложатся.
  this.clearEditorLevelPreview()
  this.reset({ x: d.pos.x, y: d.pos.y, z: d.pos.z, yaw: d.pos.yaw, pitch: d.pos.pitch }, d.propMods ?? {})
  const water = waterAt(d.pos.x, d.pos.z)
  if (water && d.pos.y + 0.9 < water.level + 1) {
    X.player.pos.y = Math.max(water.bottom + 0.95, d.pos.y + 0.9)
    X.player.prev.copy(X.player.pos)
    X.player.body.setTranslation(X.player.pos, true)
    X.player.body.setNextKinematicTranslation(X.player.pos)
    X.player.grounded = false
  }
  X.player.swimming = isSwimming(X.player, water)
  if (typeof d.air === 'number' && Number.isFinite(d.air)) X.player.air = Math.max(0, Math.min(MAX_AIR, d.air))
  resetBuggy(validBoatSave(d.boat) && d.boat.occupied ? { ...d.vehicle, occupied: false } : d.vehicle)
  resetBoat(d.boat)
  if (r.restoredFromBackup) G().note('Основное сохранение повреждено — загружена резервная копия', 'warn')
  if (r.restoredFromEmergency) G().note('Восстановлена аварийная копия игровой сессии', 'warn')
  this.lock()
  checkpointGameSession.call(this)
  this.warmWorld()
  await this.warmed
  return true
}
