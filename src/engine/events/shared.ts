import { CHUNK } from '../terrain'
export const CELL = CHUNK * 2 // события ищем по крупным клеткам, чтобы не спавнить каждые 64 м
/** реальный ключ чанка — чтобы объекты события корректно выгружались вместе с чанком */
export const chunkKey = (x: number, z: number) => Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK)

export function spec(i: number, k: string, x: number, y: number, z: number, extra: Record<string, any> = {}) {
  return { id: `ev:${Math.round(x)}:${Math.round(z)}:${i}`, k, x, y, z, ...extra }
}
