/**
 * Какие участки эрозии нужны чанку. Чанк строится только тогда, когда готовы все участки,
 * которые влияют на его точки. Иначе соседние чанки получат рельеф с эрозией и без неё, и между ними будет шов.
 *
 * Участок (i, j) влияет на точки своей области ±step (hat-функция). Для прямоугольника чанка
 * это все участки, чья поддержка пересекается с ним.
 */
import { tilesAt, type TileGrid } from './erosion-blend'

export interface TileIndex {
  i: number
  j: number
}

/** Участки, влияющие на прямоугольник [minX, maxX] × [minZ, maxZ]. Дубликатов нет. */
export function tilesForRect(minX: number, minZ: number, maxX: number, maxZ: number, grid: TileGrid): TileIndex[] {
  const seen = new Set<string>()
  const out: TileIndex[] = []
  // Сетка точек внутри прямоугольника: достаточно углов и узлов шага, чтобы покрыть все участки.
  const stepX = grid.step / 2
  for (let x = minX; x <= maxX + 1e-9; x += stepX)
    for (let z = minZ; z <= maxZ + 1e-9; z += stepX) {
      for (const t of tilesAt(x, z, grid)) {
        const k = `${t.i},${t.j}`
        if (!seen.has(k)) {
          seen.add(k)
          out.push({ i: t.i, j: t.j })
        }
      }
    }
  // Углы прямоугольника тоже учитываем (сетка может их не задеть при не кратном шаге размере).
  for (const [x, z] of [[minX, minZ], [maxX, minZ], [minX, maxZ], [maxX, maxZ]] as const)
    for (const t of tilesAt(x, z, grid)) {
      const k = `${t.i},${t.j}`
      if (!seen.has(k)) {
        seen.add(k)
        out.push({ i: t.i, j: t.j })
      }
    }
  return out
}

/** Участки чанка (cx, cz) размера size. Чанк занимает [cx·size, (cx+1)·size]. */
export function tilesForChunk(cx: number, cz: number, size: number, grid: TileGrid): TileIndex[] {
  return tilesForRect(cx * size, cz * size, (cx + 1) * size, (cz + 1) * size, grid)
}

/** Чанк готов, когда готовы все его участки. */
export function chunkErosionReady(cx: number, cz: number, size: number, grid: TileGrid, isReady: (i: number, j: number) => boolean): boolean {
  return tilesForChunk(cx, cz, size, grid).every((t) => isReady(t.i, t.j))
}
