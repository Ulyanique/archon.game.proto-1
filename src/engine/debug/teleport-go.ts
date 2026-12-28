// Перенос к точке из меню: переключает режим бункера под точку и сбрасывает сцену.
import { engine } from '../engine'
import { G } from '../../game/store'
import { setBunkerTransit } from '../home/bunker/transit'
import type { TeleportPoint } from './teleport-points'

export function teleportToPoint(p: TeleportPoint) {
  if (G().flags.editor_level_preview !== true) setBunkerTransit(p.id === 'bunker')
  engine.closeUI()
  engine.reset({ x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: 0 }, {})
}
