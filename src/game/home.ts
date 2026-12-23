// Канонические координаты квартиры игрока: 3-й этаж жилого корпуса №2 в «Приёмной-9».
// Чистый модуль без зависимостей от Three/Rapier, доступный и логике/UI, и движку.

/** Высота чистого пола квартиры игрока (2 × FLOOR_H = 6.4 м). */
export const HOME_FLOOR_Y = 6.4

/** Изолированный стартовый бункер под центральным чанком поселения. */
export const BUNKER_FLOOR_Y = -10
export const BUNKER_SPAWN = { x: 5.0, y: BUNKER_FLOOR_Y, z: 13.5, yaw: 0, pitch: 0 } as const
export const BUNKER_BED = { x: 3.58, y: BUNKER_FLOOR_Y, z: 12.1 } as const
export const BUNKER_STASH = { x: 6.45, y: BUNKER_FLOOR_Y, z: 13.55 } as const

/**
 * Ось капитальной внутренней стены, отделяющей лестничную клетку от жилых квартир.
 * Согласована с шагом навигационной сетки (колонка i=26 — площадка подъезда, i=27 — стена с проёмами дверей).
 */
export const HOME_STAIRWELL_WALL_X = -24.22

/** Входная дверь квартиры №3 игрока (с лестничной площадки 3-го этажа в прихожую). */
export const HOME_APT_DOOR = {
  id: 'hub:entry:residential:apt3',
  name: 'Дверь квартиры №3',
  x: HOME_STAIRWELL_WALL_X,
  y: HOME_FLOOR_Y,
  z: 29.8,
  w: 1.24,
  h: 2.18,
  ry: Math.PI / 2,
  swing: 1,
} as const

/** Межкомнатная дверь санузла внутри квартиры №3. */
export const HOME_BATH_DOOR = {
  id: 'hub:entry:residential:apt3-bath',
  name: 'Дверь санузла',
  x: -23.08,
  y: HOME_FLOOR_Y,
  z: 24.06,
  w: 1.12,
  h: 2.12,
  ry: 0,
  swing: 1,
} as const

/** Входная дверь жилой секции соседей на 2-м этаже (прямо напротив площадки лестницы, ячейка navgrid j=16). */
export const RESIDENTIAL_F2_DOOR = {
  id: 'hub:entry:residential:apt2',
  name: 'Дверь жилой секции №2',
  x: HOME_STAIRWELL_WALL_X,
  y: 3.2,
  z: 24.0,
  w: 1.24,
  h: 2.18,
  ry: -Math.PI / 2,
  swing: 1,
} as const

/** Начальный домашний запас в личном ящике нового персонажа. */
export const INITIAL_HOME_STASH: Record<string, number> = {
  d_water: 1,
  f_ration: 1,
  c_scrap: 2,
}

/** Стартовая точка новой игры теперь находится в изолированном бункере. */
export const HOME_SPAWN = BUNKER_SPAWN

/** Точка пробуждения у бункерной койки после гибели и эвакуации домой. */
export const HOME_RESPAWN = {
  x: BUNKER_BED.x - 0.9,
  y: BUNKER_FLOOR_Y,
  z: BUNKER_BED.z,
  yaw: Math.PI / 2,
  pitch: 0,
} as const

/** Кровать игрока изголовьем к глухому восточному простенку спальной зоны. */
export const HOME_BED = {
  x: -19.25,
  y: HOME_FLOOR_Y,
  z: 25.45,
  ry: -Math.PI / 2,
} as const

/** Личный стальной рундук рядом с кроватью у восточной стены квартиры. */
export const HOME_STASH = {
  x: -18.62,
  y: HOME_FLOOR_Y,
  z: 26.68,
  ry: -Math.PI / 2,
} as const

/** Место отдыха и ожидания компаньона у дивана в гостиной зоне квартиры. */
export const HOME_COMPANION_SPOT = {
  x: -20.45,
  y: HOME_FLOOR_Y,
  z: 29.45,
  yaw: 0,
} as const

/** Старая точка появления у южных ворот — сохраняется для совместимости старых сейвов. */
export const LEGACY_GATE_SPAWN = {
  x: 0,
  y: 0,
  z: 58,
  yaw: 0,
  pitch: 0,
} as const

/** Safe exterior arrival point at the south gate, also used by the bunker menu exit. */
export const SURFACE_ENTRY_SPAWN = LEGACY_GATE_SPAWN

/** Функциональные комнаты квартиры №3, используемые в том числе для акустики. */
export type HomeRoom = 'bedroom' | 'bathroom'
export function homeRoomAt(x: number, z: number): HomeRoom | null {
  if (x >= -24.3 && x <= -21.72 && z >= 21.05 && z <= 24.38) return 'bathroom'
  if (x > -21.72 && x <= -18.2 && z >= 20.8 && z <= 27.15) return 'bedroom'
  return null
}

/** Проверяет, находится ли точка (на уровне стоп) в стартовом бункере или legacy-квартире игрока. */
export function isPlayerInHome(x: number, feetY: number, z: number): boolean {
  const inBunker = x >= 1.3 && x <= 26.7 && z >= 0.8 && z <= 19.2 && Math.abs(feetY - BUNKER_FLOOR_Y) < 2.2
  const inApartment = x >= HOME_STAIRWELL_WALL_X && x <= -18.2 && z >= 21.2 && z <= 30.8 && Math.abs(feetY - HOME_FLOOR_Y) < 2.2
  return inBunker || inApartment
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
  surface?: 'wood' | 'metal' | 'concrete'
}

/** Габариты мебели и сантехники 2-го и 3-го этажей (единый источник для Rapier и navgrid). */
export const RESIDENTIAL_UPPER_OBSTACLES: readonly ResidentialObstacle[] = [
  // 2-й этаж (жилая секция соседей — Марты Клин и Яна Вебера)
  { id: 'res:f2:bed1', floorY: 3.2, x: -19.25, z: 25.45, sx: 0.9, sy: 0.68, sz: 2.0, ry: -Math.PI / 2, surface: 'wood' },
  { id: 'res:f2:bed2', floorY: 3.2, x: -19.25, z: 23.65, sx: 0.9, sy: 0.68, sz: 2.0, ry: -Math.PI / 2, surface: 'wood' },
  { id: 'res:f2:table', floorY: 3.2, x: -22.05, z: 27.4, sx: 0.9, sy: 0.78, sz: 1.5, ry: 0, surface: 'wood' },
  { id: 'res:f2:shelf', floorY: 3.2, x: -19.08, z: 21.48, sx: 1.6, sy: 1.7, sz: 0.42, ry: 0, surface: 'metal' },
  { id: 'res:f2:lockers', floorY: 3.2, x: -23.84, z: 27.8, sx: 1.76, sy: 1.9, sz: 0.54, ry: Math.PI / 2, surface: 'metal' },
  { id: 'res:f2:parts', floorY: 3.2, x: -18.62, z: 26.75, sx: 0.65, sy: 0.38, sz: 0.6, ry: -Math.PI / 2, surface: 'metal' },
  { id: 'res:f2:sink', floorY: 3.2, x: -23.1, z: 30.35, sx: 0.7, sy: 1.0, sz: 0.5, ry: Math.PI, surface: 'metal' },

  // 3-й этаж — Квартира №3 игрока
  { id: 'res:f3:bed', floorY: HOME_FLOOR_Y, x: HOME_BED.x, z: HOME_BED.z, sx: 0.9, sy: 0.68, sz: 2.0, ry: HOME_BED.ry, surface: 'wood' },
  { id: 'res:f3:shelf', floorY: HOME_FLOOR_Y, x: -19.08, z: 21.48, sx: 1.6, sy: 1.7, sz: 0.42, ry: 0, surface: 'metal' },
  { id: 'res:f3:lockers', floorY: HOME_FLOOR_Y, x: -21.58, z: 22.55, sx: 1.76, sy: 1.9, sz: 0.54, ry: Math.PI / 2, surface: 'metal' },
  { id: 'res:f3:kitchen', floorY: HOME_FLOOR_Y, x: -23.82, z: 25.68, sx: 2.86, sy: 1.0, sz: 0.6, ry: Math.PI / 2, surface: 'wood' },
  { id: 'res:f3:stove', floorY: HOME_FLOOR_Y, x: -23.76, z: 26.86, sx: 0.92, sy: 0.88, sz: 0.72, ry: Math.PI / 2, surface: 'metal' },
  { id: 'res:f3:table', floorY: HOME_FLOOR_Y, x: -22.05, z: 26.55, sx: 0.9, sy: 0.78, sz: 1.5, ry: 0, surface: 'wood' },
  { id: 'res:f3:sofa', floorY: HOME_FLOOR_Y, x: -19.32, z: 30.32, sx: 1.88, sy: 0.82, sz: 0.84, ry: Math.PI, surface: 'wood' },
  { id: 'res:f3:side-table', floorY: HOME_FLOOR_Y, x: -18.5, z: 29.52, sx: 0.48, sy: 0.62, sz: 0.48, ry: 0, surface: 'wood' },
  { id: 'res:f3:entryway', floorY: HOME_FLOOR_Y, x: -22.95, z: 30.56, sx: 1.06, sy: 0.52, sz: 0.38, ry: Math.PI, surface: 'wood' },
  { id: 'res:f3:bath-wc', floorY: HOME_FLOOR_Y, x: -23.09, z: 21.72, sx: 0.46, sy: 0.78, sz: 0.66, ry: 0, surface: 'concrete' },
  { id: 'res:f3:bath-sink', floorY: HOME_FLOOR_Y, x: -22.28, z: 23.18, sx: 0.7, sy: 1.0, sz: 0.5, ry: -Math.PI / 2, surface: 'metal' },
]
