export const ROOM_X0 = 2
export const ROOM_X1 = 26
export const ROOM_Z0 = 0
export const ROOM_Z1 = 20
export const HALL_Z0 = 8.0
export const HALL_Z1 = 10.2

/** Identical repeated private-room shells; furniture is positioned relative to each x-span. */
export const CABIN_RANGES = [
  { id: '01', x0: 2.2, x1: 7.88 },
  { id: '02', x0: 8.12, x1: 13.88 },
  { id: '03', x0: 14.12, x1: 19.88 },
  { id: '04', x0: 20.12, x1: 25.78 },
] as const
