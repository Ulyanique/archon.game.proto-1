import { resetBuggy } from '../vehicles/buggy'
import { G, useGame } from '../../game/store'
import type { Engine } from '../engine'
import { readSave } from '../saves'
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
    menu: null,
    paused: false,
    screen: 'game',
    intro: false,
    target: null,
  })
  this.reset({ x: d.pos.x, y: d.pos.y, z: d.pos.z, yaw: d.pos.yaw, pitch: d.pos.pitch }, d.propMods ?? {})
  resetBuggy(d.vehicle)
  if (r.restoredFromBackup) G().note('Основное сохранение повреждено — загружена резервная копия', 'warn')
  this.lock()
  return true
}
