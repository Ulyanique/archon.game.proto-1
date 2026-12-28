// Геометрия служебной шахты бункера без зависимостей от движка: используется и сборкой чанка, и тестами, и точками телепорта.
import { BUNKER_FLOOR_Y } from '../../../game/home'
import { ROOM_X0, ROOM_X1, ROOM_Z0, ROOM_Z1 } from './config'

/** Центр шахты в шлюзе, размер платформы и проём в перекрытиях бункера (с запасом 0.1 м на каждую сторону). */
export const BUNKER_SHAFT = {
  id: 'bunker-shaft',
  x: 3.2,
  z: 9.1,
  size: 1.6,
  hole: { x0: 2.3, x1: 4.1, z0: 8.2, z1: 10.0 },
  /** Верх платформы на поверхности, м над рельефом (чуть выше земли). */
  surfaceTop: 0.02,
} as const

/** Проём в рельефе: платформа плюс запас 0.5 м с каждой стороны. Бордюр по краю не даёт упасть в шахту. */
export const SHAFT_TERRAIN_HOLE = {
  x0: BUNKER_SHAFT.x - BUNKER_SHAFT.size / 2 - 0.5,
  x1: BUNKER_SHAFT.x + BUNKER_SHAFT.size / 2 + 0.5,
  z0: BUNKER_SHAFT.z - BUNKER_SHAFT.size / 2 - 0.5,
  z1: BUNKER_SHAFT.z + BUNKER_SHAFT.size / 2 + 0.5,
} as const

/** Высота бордюра над землёй, м: выше шага и прыжка игрока. */
export const SHAFT_CURB_HEIGHT = 1.4
/** Уровни низа и верха платформы: низ — пол бункера, верх — поверхность. */
export const SHAFT_BOTTOM_TOP = BUNKER_FLOOR_Y
export const SHAFT_TOP_TOP = BUNKER_SHAFT.surfaceTop

/** Прямоугольники перекрытия без проёма: запад, восток, север и юг от проёма. */
export function slabPieces(hole: { x0: number; x1: number; z0: number; z1: number } = BUNKER_SHAFT.hole) {
  return [
    { x0: ROOM_X0, x1: hole.x0, z0: ROOM_Z0, z1: ROOM_Z1 },
    { x0: hole.x1, x1: ROOM_X1, z0: ROOM_Z0, z1: ROOM_Z1 },
    { x0: hole.x0, x1: hole.x1, z0: ROOM_Z0, z1: hole.z0 },
    { x0: hole.x0, x1: hole.x1, z0: hole.z1, z1: ROOM_Z1 },
  ].filter((r) => r.x1 - r.x0 > 0.01 && r.z1 - r.z0 > 0.01)
}
