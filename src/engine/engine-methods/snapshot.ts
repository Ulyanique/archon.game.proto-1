import { saveBoat } from '../vehicles/boat/runtime'
import { MAX_AIR } from '../water/config'
import { saveBuggy } from '../vehicles/buggy'
import { G } from '../../game/store'
import { X } from '../ctx'
import type { Engine } from '../engine'
export function EngineSnapshot(this: Engine, inlineDocument = false): any {
  const s = G()
  const P = X.player
  const keys = [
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
  ] as const
  const o: any = {}
  for (const k of keys) o[k] = (s as any)[k]
  // сохраняем изменения мира: состояние выгруженных объектов
  const mods = { ...X.propMods }
  for (const p of X.props) {
    if (p.kind === 'corpse' || p.kind === 'item') continue
    const t = p.body.translation()
    if (Math.hypot(t.x - p.home[0], t.y - p.home[1], t.z - p.home[2]) > 0.4) mods[p.id] = [t.x, t.y, t.z]
  }
  o.pos = { x: P.pos.x, y: P.pos.y - 0.9, z: P.pos.z, yaw: P.yaw, pitch: P.pitch }
  o.propMods = mods
  if (P.air < MAX_AIR) o.air = P.air
  if (this.sceneRuntime) {
    o.time = this.sceneRuntime.currentHours
    o.scene = this.sceneRuntime.saveState(inlineDocument)
  }
  const vehicle = saveBuggy()
  if (vehicle) o.vehicle = vehicle
  o.boat = saveBoat()
  return o
}
