import { CHUNK } from '../terrain'

/** размер клетки навигации, м (чанк 64 м → 44 клетки) */
export const NAV_CELL = CHUNK / 44

/** запас свободного места вокруг препятствия, м */
export const CLEAR = 0.34

/** максимальная высота ступеньки, которую NPC переступает без прыжка */
export const STEP_UP = 0.55

/** проходимая высота над клеткой */
export const BODY_H = 1.7

export const MAX_CACHE = 96
