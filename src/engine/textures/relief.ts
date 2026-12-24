import * as THREE from 'three'
import { tileCells, tileFbm } from './lattice'

/**
 * Карты рельефа: R и G — наклон нормали, B — высота, A — маска (камешки, трещины, впадины).
 * Одна такая карта заменяет картинку, карту нормалей и карту впадин: шейдер сам решает, каким
 * цветом красить высокое и низкое, поэтому один камень годится для земли, склона и валуна.
 */
export const RELIEF_SIZE = 512
export type Relief = 'soil' | 'clay' | 'rock' | 'plaster' | 'bark' | 'weave' | 'worn' | 'grain' | 'sheet'
const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }

interface Heights { height: Float32Array; mask: Float32Array; steep: number }

/** Утоптанный песок с редкой галькой и мелкой крошкой. */
function soil(size: number): Heights {
  const broad = tileFbm(size, 5, 21, 6, 0.55), grain = tileFbm(size, 64, 55, 2, 0.7), stones = tileCells(size, 34, 410), crumbs = tileCells(size, 70, 620), chips = tileCells(size, 61, 640)
  const height = new Float32Array(size * size), mask = new Float32Array(size * size)
  for (let i = 0; i < height.length; i++) {
    // Камешек — сколотый, а не круглый: край ломает крупный шум, верх срезан.
    const key = stones.id[i]!, r = key > 0.9 ? 0.12 + (key - 0.9) * 2.2 : 0, small = crumbs.id[i]! > 0.8 ? 0.24 : 0
    const edge = stones.first[i]! * (0.78 + chips.first[i]! * 0.4 + (broad[i]! - 0.5) * 0.5)
    const stone = r > 0 ? Math.min(0.62, Math.sqrt(Math.max(0, 1 - (edge / r) ** 2))) * r * 1.9 : 0
    const crumb = small > 0 ? Math.sqrt(Math.max(0, 1 - (crumbs.first[i]! / small) ** 2)) * 0.12 : 0
    height[i] = broad[i]! * 0.5 + grain[i]! * 0.1 + Math.max(stone, crumb)
    mask[i] = Math.max(smooth(0.02, 0.1, stone), smooth(0.02, 0.08, crumb) * 0.7)
  }
  return { height, mask, steep: 7 }
}
/** Высохшая глина: плиты с приподнятыми краями и трещинами разной глубины. */
function clay(size: number): Heights {
  const plates = tileCells(size, 9, 88, 0.95), hair = tileCells(size, 23, 131, 0.95), bend = tileFbm(size, 8, 12, 4), grain = tileFbm(size, 48, 9, 3, 0.6)
  const height = new Float32Array(size * size), mask = new Float32Array(size * size)
  for (let i = 0; i < height.length; i++) {
    // Ширина не меньше двух точек карты: более тонкая трещина рассыпается на зубцы.
    const gap = plates.edge[i]! + (grain[i]! - 0.5) * 0.02, wide = 0.035 + bend[i]! * 0.035
    const crack = 1 - smooth(wide * 0.2, wide, gap), fine = (1 - smooth(0.015, 0.09, hair.edge[i]!)) * smooth(0.48, 0.6, bend[i]!) * 0.45
    mask[i] = Math.max(crack, fine)
    height[i] = 0.55 + smooth(0.25, 0.04, gap) * 0.1 + grain[i]! * 0.09 + plates.id[i]! * 0.05 - crack * 0.4 - fine * 0.16
  }
  return { height, mask, steep: 8 }
}
/** Скала: слои, сколы и выветренные впадины. */
function rock(size: number): Heights {
  const bend = tileFbm(size, 4, 71, 5), chips = tileCells(size, 12, 205), fine = tileFbm(size, 24, 303, 4, 0.6), broad = tileFbm(size, 6, 404, 6, 0.58)
  const height = new Float32Array(size * size), mask = new Float32Array(size * size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, layer = (y / size) * 9 + bend[i]! * 3.2, step = layer - Math.floor(layer)
    const ledge = smooth(0, 0.7, step) * (1 - smooth(0.82, 1, step)), facet = chips.first[i]! * 0.5 + chips.id[i]! * 0.3, pit = 1 - smooth(0.34, 0.46, fine[i]!)
    height[i] = ledge * 0.3 + facet * 0.34 + broad[i]! * 0.5 + fine[i]! * 0.22 - pit * 0.12
    mask[i] = clamp(pit * 0.7 + (1 - smooth(0, 0.16, step)) * 0.6)
  }
  return { height, mask, steep: 9 }
}
/** Штукатурка и литой бетон: раковины, наплывы, волосяные трещины. */
function plaster(size: number): Heights {
  const broad = tileFbm(size, 6, 510, 5, 0.55), grain = tileFbm(size, 80, 530, 2, 0.7), pores = tileCells(size, 44, 540), cracks = tileCells(size, 5, 570, 0.98), bend = tileFbm(size, 10, 590, 4)
  const height = new Float32Array(size * size), mask = new Float32Array(size * size)
  for (let i = 0; i < height.length; i++) {
    const pore = pores.id[i]! > 0.9 ? 1 - smooth(0.06, 0.2, pores.first[i]!) : 0
    const crack = (1 - smooth(0.004, 0.02, cracks.edge[i]! + (grain[i]! - 0.5) * 0.012)) * smooth(0.52, 0.62, bend[i]!)
    height[i] = 0.4 + broad[i]! * 0.3 + grain[i]! * 0.09 - pore * 0.1 - crack * 0.18
    mask[i] = Math.max(pore * 0.6, crack)
  }
  return { height, mask, steep: 5 }
}
/** Кора: продольные борозды, разорванные на пластины. */
function bark(size: number): Heights {
  const broad = tileFbm(size, 6, 612, 4), grain = tileFbm(size, 40, 633, 3, 0.6), height = new Float32Array(size * size), mask = new Float32Array(size * size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    // Сжатие по ширине в целое число раз сохраняет плитку бесшовной и вытягивает рисунок вдоль ствола.
    const i = y * size + x, wave = broad[y * size + ((x * 5) % size)]!, bend = broad[i]!, ridge = 1 - Math.abs(((wave * 5.5 + bend * 1.2) % 1) * 2 - 1)
    const split = smooth(0.44, 0.38, grain[((y * 2) % size) * size + x]!) * 0.35
    height[i] = smooth(0.05, 0.75, ridge) * 0.62 + grain[i]! * 0.22 - split
    mask[i] = clamp((1 - smooth(0, 0.28, ridge)) * 0.85 + split)
  }
  return { height, mask, steep: 10 }
}
/** Грубая ткань: нити основы и утка через одну, складки и затяжки. */
function weave(size: number): Heights {
  const fold = tileFbm(size, 5, 711, 4), fuzz = tileFbm(size, 90, 733, 2, 0.7), THREADS = 64, height = new Float32Array(size * size), mask = new Float32Array(size * size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, u = (x / size) * THREADS, v = (y / size) * THREADS, over = (Math.floor(u) + Math.floor(v)) % 2 === 0
    const along = over ? v - Math.floor(v) : u - Math.floor(u), thread = Math.sin(Math.PI * (over ? u - Math.floor(u) : v - Math.floor(v))), arch = Math.sin(Math.PI * along)
    height[i] = fold[i]! * 1.5 + thread * 0.11 + arch * 0.05 + fuzz[i]! * 0.1
    mask[i] = clamp((1 - thread * arch) * 0.55 - 0.1)
  }
  return { height, mask, steep: 6 }
}
/** Металл под краской: царапины, забоины и сколы до основы. A — где краски нет. */
function worn(size: number): Heights {
  const broad = tileFbm(size, 5, 811, 7, 0.62), fleck = tileFbm(size, 26, 819, 5, 0.68), grain = tileFbm(size, 70, 833, 2, 0.7), dents = tileCells(size, 9, 845), height = new Float32Array(size * size), mask = new Float32Array(size * size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, scratchA = tileLine(size, x, y, 7, 1), scratchB = tileLine(size, x, y, 11, -2), chip = smooth(0.63, 0.69, broad[i]! * 0.55 + fleck[i]! * 0.62 + (grain[i]! - 0.5) * 0.1 - 0.02)
    const scratch = Math.max(scratchA, scratchB) * smooth(0.45, 0.6, broad[(i + size * 97) % (size * size)]!), dent = dents.id[i]! > 0.75 ? 1 - smooth(0.05, 0.3, dents.first[i]!) : 0
    height[i] = 0.5 + broad[i]! * 0.12 + grain[i]! * 0.04 - chip * 0.09 - scratch * 0.07 - dent * 0.16
    mask[i] = Math.max(chip, scratch * 0.8)
  }
  return { height, mask, steep: 6 }
}
/** Редкие прямые царапины под целым наклоном: линия замыкается сама в себя на краю плитки. */
function tileLine(size: number, x: number, y: number, count: number, slope: number) {
  const t = (((y + (x * slope)) / size) * count) % 1, d = Math.abs((t < 0 ? t + 1 : t) - 0.5) * (size / count)
  return d < 1.1 ? 1 : 0
}
/** Древесина: волокна вдоль детали, поры и редкие сучки. Рисунок сжат поперёк в целое число раз, поэтому плитка бесшовна. */
function grain(size: number): Heights {
  const rings = tileFbm(size, 4, 911, 5, 0.55), fibre = tileFbm(size, 10, 923, 4, 0.62), pores = tileFbm(size, 22, 937, 2, 0.6), height = new Float32Array(size * size), mask = new Float32Array(size * size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, bend = rings[i]!, wave = rings[((y * 5) % size) * size + x]!, line = 1 - Math.abs(((wave * 6 + bend * 1.5) % 1) * 2 - 1)
    const thread = fibre[((y * 9) % size) * size + x]!, pore = smooth(0.62, 0.7, pores[((y * 11) % size) * size + x]!)
    height[i] = 0.5 + thread * 0.2 + line * 0.1 - pore * 0.14
    mask[i] = clamp(pore * 0.55 + smooth(0.75, 1, line) * 0.4)
  }
  return { height, mask, steep: 4 }
}
/** Листовой металл под краской: плавные вмятины, «апельсиновая корка» и тонкие царапины. Трещин здесь быть не может. */
function sheet(size: number): Heights {
  const dents = tileFbm(size, 3, 951, 3, 0.45), peel = tileFbm(size, 72, 967, 2, 0.6), where = tileFbm(size, 6, 971, 4), height = new Float32Array(size * size), mask = new Float32Array(size * size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, hair = Math.max(tileLine(size, x, y, 5, 1), tileLine(size, x, y, 4, -3)) * smooth(0.56, 0.68, where[i]!)
    height[i] = 0.5 + dents[i]! * 0.5 + peel[i]! * 0.022 - hair * 0.02
    mask[i] = hair * 0.4
  }
  return { height, mask, steep: 5 }
}
const MAKERS: Record<Relief, (size: number) => Heights> = { soil, clay, rock, plaster, bark, weave, worn, grain, sheet }

export function reliefPixels(kind: Relief, size = RELIEF_SIZE) {
  const { height, mask, steep } = MAKERS[kind](size), data = new Uint8Array(size * size * 4)
  let low = Infinity, high = -Infinity
  for (const value of height) { if (value < low) low = value; if (value > high) high = value }
  const scale = steep * (size / 512)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const at = y * size + x, row = y * size, up = ((y + 1) % size) * size + x, down = ((y + size - 1) % size) * size + x
    const dx = (height[row + ((x + size - 1) % size)]! - height[row + ((x + 1) % size)]!) * scale, dy = (height[down]! - height[up]!) * scale
    const length = Math.sqrt(dx * dx + dy * dy + 1)
    data[at * 4] = Math.round((dx / length) * 127 + 128)
    data[at * 4 + 1] = Math.round((dy / length) * 127 + 128)
    data[at * 4 + 2] = Math.round(((height[at]! - low) / (high - low)) * 255)
    data[at * 4 + 3] = Math.round(clamp(mask[at]!) * 255)
  }
  return data
}

const maps = new Map<Relief, THREE.DataTexture>()
/** Карты общие на всю игру и не освобождаются вместе с чанками. */
export function reliefMap(kind: Relief) {
  let map = maps.get(kind)
  if (map) return map
  map = new THREE.DataTexture(reliefPixels(kind), RELIEF_SIZE, RELIEF_SIZE)
  map.name = `relief:${kind}`
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 8
  map.needsUpdate = true
  maps.set(kind, map)
  return map
}
