// Канонические координаты квартиры игрока: 3-й этаж жилого корпуса №2 в «Приёмной-9».
// Чистый модуль без зависимостей от Three/Rapier, доступный и логике/UI, и движку.

/** Высота чистого пола квартиры игрока (2 × FLOOR_H = 6.4 м). */
export const HOME_FLOOR_Y = 6.4

/** Начальный домашний запас в личном ящике нового персонажа. */
export const INITIAL_HOME_STASH: Record<string, number> = {
  d_water: 1,
  f_ration: 1,
  c_scrap: 2,
}

/** Точка появления нового персонажа: южная часть квартиры лицом в комнату и к выходу на лестницу. */
export const HOME_SPAWN = {
  x: -22.2,
  y: HOME_FLOOR_Y,
  z: 28.8,
  yaw: 0,
  pitch: 0,
} as const

/** Точка пробуждения у своей койки после гибели и эвакуации домой. */
export const HOME_RESPAWN = {
  x: -22.0,
  y: HOME_FLOOR_Y,
  z: 24.2,
  yaw: Math.PI,
  pitch: 0,
} as const

/** Койка игрока в северо-восточном углу квартиры. */
export const HOME_BED = {
  x: -20.6,
  y: HOME_FLOOR_Y,
  z: 22.6,
} as const

/** Личный стальной рундук у восточной стены квартиры. */
export const HOME_STASH = {
  x: -18.68,
  y: HOME_FLOOR_Y,
  z: 25.2,
  ry: -Math.PI / 2,
} as const

/** Спальное место и точка ожидания компаньона в квартире игрока. */
export const HOME_COMPANION_SPOT = {
  x: -25.6,
  y: HOME_FLOOR_Y,
  z: 26.0,
  yaw: -Math.PI / 2,
} as const

/** Старая точка появления у южных ворот — сохраняется для совместимости старых сейвов. */
export const LEGACY_GATE_SPAWN = {
  x: 0,
  y: 0,
  z: 58,
  yaw: 0,
  pitch: 0,
} as const

/** Проверяет, находится ли точка (на уровне стоп) внутри квартиры игрока на 3-м этаже жилблока. */
export function isPlayerInHome(x: number, feetY: number, z: number): boolean {
  return x >= -29.8 && x <= -18.2 && z >= 21.2 && z <= 30.8 && Math.abs(feetY - HOME_FLOOR_Y) < 2.2
}

export interface ResidentialObstacle {
  id: string
  floorY: number
  x: number
  z: number
  sx: number
  sy: number
  sz: number
  ry: number
}

/** Габариты дополнительной мебели квартир 2-го и 3-го этажей (общие для Rapier и navgrid). */
export const RESIDENTIAL_UPPER_OBSTACLES: readonly ResidentialObstacle[] = [
  // 2-й этаж (квартира соседей — Марты Клин и Яна Вебера)
  { id: 'res:f2:bed2', floorY: 3.2, x: -23.8, z: 22.6, sx: 1.2, sy: 0.72, sz: 2.1, ry: 0 },
  { id: 'res:f2:lockers', floorY: 3.2, x: -18.82, z: 25.8, sx: 1.76, sy: 1.9, sz: 0.56, ry: -Math.PI / 2 },
  { id: 'res:f2:parts', floorY: 3.2, x: -18.9, z: 28.1, sx: 0.65, sy: 0.38, sz: 0.6, ry: -Math.PI / 2 },
  { id: 'res:f2:sink', floorY: 3.2, x: -20.2, z: 30.05, sx: 0.7, sy: 1.0, sz: 0.5, ry: Math.PI },
  // 3-й этаж (квартира игрока — кв. 3)
  { id: 'res:f3:lockers', floorY: 6.4, x: -18.82, z: 27.9, sx: 1.76, sy: 1.9, sz: 0.56, ry: -Math.PI / 2 },
  { id: 'res:f3:sink', floorY: 6.4, x: -20.2, z: 30.05, sx: 0.7, sy: 1.0, sz: 0.5, ry: Math.PI },
  { id: 'res:f3:plant', floorY: 6.4, x: -19.05, z: 29.95, sx: 0.38, sy: 0.56, sz: 0.38, ry: Math.PI },
]
