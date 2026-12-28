import { hash2 } from '../noise'

/** Бесшовный шум целой картинкой: одна решётка на октаву, без хэша в каждом пикселе. */
export function tileNoise(size: number, cells: number, seed: number, out = new Float32Array(size * size), weight = 1) {
  const lattice = new Float32Array(cells * cells)
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) lattice[j * cells + i] = hash2(i, j, seed)
  const left = new Int32Array(size), right = new Int32Array(size), blend = new Float32Array(size)
  for (let i = 0; i < size; i++) {
    const at = (i / size) * cells, cell = Math.floor(at), t = at - cell
    left[i] = cell % cells; right[i] = (cell + 1) % cells; blend[i] = t * t * (3 - 2 * t)
  }
  for (let y = 0; y < size; y++) {
    const top = left[y]! * cells, bottom = right[y]! * cells, v = blend[y]!
    for (let x = 0; x < size; x++) {
      const l = left[x]!, r = right[x]!, u = blend[x]!
      const a = lattice[top + l]! + (lattice[top + r]! - lattice[top + l]!) * u, b = lattice[bottom + l]! + (lattice[bottom + r]! - lattice[bottom + l]!) * u
      out[y * size + x]! += (a + (b - a) * v) * weight
    }
  }
  return out
}

/** Сумма октав, приведённая к 0–1 вокруг середины 0,5. */
export function tileFbm(size: number, cells: number, seed: number, octaves: number, gain = 0.5) {
  const out = new Float32Array(size * size)
  let weight = 1, total = 0
  for (let octave = 0, n = cells; octave < octaves && n <= size / 2; octave++, n *= 2) { total += weight; tileNoise(size, n, seed + octave * 31, out, weight); weight *= gain }
  for (let i = 0; i < out.length; i++) out[i]! /= total
  return out
}

export interface Cells { first: Float32Array; second: Float32Array; id: Float32Array; edge: Float32Array }
/** Ячейки Вороного на торе: до ближайшего и второго узла и до границы (в долях ячейки), случайное число ячейки. */
export function tileCells(size: number, cells: number, seed: number, jitter = 0.9): Cells {
  const first = new Float32Array(size * size), second = new Float32Array(size * size), id = new Float32Array(size * size), edge = new Float32Array(size * size)
  const px = new Float32Array(cells * cells), py = new Float32Array(cells * cells), key = new Float32Array(cells * cells)
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    const at = j * cells + i
    px[at] = 0.5 + (hash2(i, j, seed) - 0.5) * jitter; py[at] = 0.5 + (hash2(i, j, seed + 1) - 0.5) * jitter; key[at] = hash2(i, j, seed + 2)
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x / size) * cells, v = (y / size) * cells, ci = Math.floor(u), cj = Math.floor(v)
    let a = 9, b = 9, own = 0, nx = 0, ny = 0, ni = 0, nj = 0
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const at = ((cj + j + cells) % cells) * cells + ((ci + i + cells) % cells), dx = ci + i + px[at]! - u, dy = cj + j + py[at]! - v, d = dx * dx + dy * dy
      if (d < a) { b = a; a = d; own = key[at]!; nx = dx; ny = dy; ni = i; nj = j } else if (d < b) b = d
    }
    // Граница — середина между узлами; разность расстояний дала бы клинья там, где узлы далеки.
    let border = 9
    for (let j = nj - 2; j <= nj + 2; j++) for (let i = ni - 2; i <= ni + 2; i++) {
      if (i === ni && j === nj) continue
      const at = ((cj + j + cells * 2) % cells) * cells + ((ci + i + cells * 2) % cells), dx = ci + i + px[at]! - u, dy = cj + j + py[at]! - v
      const ex = dx - nx, ey = dy - ny, span = Math.sqrt(ex * ex + ey * ey)
      if (span > 1e-6) border = Math.min(border, ((nx + dx) * ex + (ny + dy) * ey) / (2 * span))
    }
    const at = y * size + x
    edge[at] = Math.max(0, border)
    first[at] = Math.sqrt(a); second[at] = Math.sqrt(b); id[at] = own
  }
  return { first, second, id, edge }
}
