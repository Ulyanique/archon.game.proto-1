import { HOME_FLOOR_Y, HOME_STAIRWELL_WALL_X } from '../../../game/home'
import { FLOOR_H } from '../../hub-layout'
import { Parts, batchStaticAssembly } from '../../assemblies'
import { label } from '../../assemblies/label'

export function buildFloorSigns() {
  const p = new Parts()
  const wallFace = HOME_STAIRWELL_WALL_X - 0.105
  p.box('sign-f1', label('1 ЭТАЖ · ВАХТА И ОБЩАЯ ПЕЧЬ'), [0.64, 0.11, 0.012], [-26.1, 2.15, 29.85], [0, Math.PI / 2, 0])
  p.box('sign-f2', label('2 ЭТАЖ · СЕКЦИЯ ЖИЛЬЦОВ'), [0.64, 0.11, 0.012], [wallFace, FLOOR_H + 2.28, 25.1], [0, -Math.PI / 2, 0])
  p.box('sign-f3', label('3 ЭТАЖ · КВАРТИРА №3'), [0.64, 0.11, 0.012], [wallFace, HOME_FLOOR_Y + 2.28, 27.65], [0, -Math.PI / 2, 0])
  batchStaticAssembly(p.g)
  return p.g
}
