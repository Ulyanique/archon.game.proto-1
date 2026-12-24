import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { loft, type Ring } from './loft'

export type Tone = readonly [number, number, number]
const tones = new Map<string, Tone>()
export function tone(hex: string): Tone {
  let made = tones.get(hex)
  if (!made) tones.set(hex, (made = new THREE.Color(hex).toArray() as [number, number, number]))
  return made
}
/** Сдвиг тона: больше единицы — светлее, меньше — темнее. */
export const tinge = (hex: string, by: number): Tone => { const [r, g, b] = tone(hex); return [r * by, g * by, b * by] }
export const blend = (a: Tone, b: Tone, t: number): Tone => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

const mixed = new THREE.Color(), other = new THREE.Color()
/** Смесь двух цветов строкой: выгоревшая ткань, приглушённая накладка. */
export const mixHex = (a: string, b: string, t: number) => `#${mixed.set(a).lerp(other.set(b), t).getHexString()}`

/** Цвет в вершинах: деталь из разных материалов на вид остаётся одним вызовом отрисовки. */
export function tinted(geometry: THREE.BufferGeometry, color: Tone | ((x: number, y: number, z: number) => Tone)) {
  const at = geometry.getAttribute('position'), data = new Float32Array(at.count * 3)
  for (let i = 0; i < at.count; i++) data.set(typeof color === 'function' ? color(at.getX(i), at.getY(i), at.getZ(i)) : color, i * 3)
  geometry.setAttribute('color', new THREE.BufferAttribute(data, 3))
  return geometry
}

export interface Place { at?: readonly [number, number, number]; turn?: readonly [number, number, number]; size?: readonly [number, number, number] | number }
const spot = new THREE.Object3D()
let coarse = false
/** Собирает ту же модель грубо, для дали: сечения реже, мелочь меньше двух сантиметров не попадает в меш. */
export function coarsely<T>(build: () => T): T {
  coarse = true
  try { return build() } finally { coarse = false }
}
/** Число делений с поправкой на дальность. */
export const rough = (fine: number, least = 3) => (coarse ? Math.max(least, Math.round(fine * 0.5)) : fine)
const TINY = 0.021

/** Собирает жёсткую часть модели: формы складываются с цветом и местом, на выходе один меш. */
export class Sculpt {
  private readonly parts: THREE.BufferGeometry[] = []
  private readonly tiny: THREE.BufferGeometry[] = []
  add(geometry: THREE.BufferGeometry, color: Tone | ((x: number, y: number, z: number) => Tone), { at = [0, 0, 0], turn = [0, 0, 0], size = 1 }: Place = {}) {
    const part = tinted(geometry, color)
    spot.position.set(...at)
    spot.rotation.set(...turn)
    if (typeof size === 'number') spot.scale.setScalar(size)
    else spot.scale.set(...size)
    spot.updateMatrix()
    part.applyMatrix4(spot.matrix)
    if (coarse) part.computeBoundingSphere()
    ;(coarse && part.boundingSphere!.radius < TINY ? this.tiny : this.parts).push(part)
    return this
  }
  mesh(material: THREE.Material, name = '') {
    // Огни видны издалека, их не выбрасываем.
    const kept = name === 'glow' || name === 'eye' || !this.parts.length ? [...this.parts, ...this.tiny] : this.parts
    const flat = kept.some((part) => !part.index), pieces = kept.map((part) => { if (!flat || !part.index) return part; const plain = part.toNonIndexed(); part.dispose(); return plain })
    const geometry = mergeGeometries(pieces, false)
    for (const piece of pieces) piece.dispose()
    if (!geometry) throw new Error('Несовместимая геометрия модели')
    const mesh = new THREE.Mesh(geometry, material)
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
}

/**
 * Коробка с фаской: у каждого угла по вершине на три грани с нормалью этой грани, поэтому фаска ловит плавный блик.
 * 24 вершины и 44 треугольника — втрое дешевле `RoundedBoxGeometry`, и меш остаётся индексированным.
 */
export function chamfer(w: number, h: number, d: number, r = 0.012) {
  const half = [w / 2, h / 2, d / 2] as const, cut = Math.min(r, half[0] * 0.95, half[1] * 0.95, half[2] * 0.95), position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = []
  const at = (corner: number, axis: number) => corner * 3 + axis, sign = (corner: number, axis: number) => (corner & (1 << axis) ? 1 : -1)
  for (let corner = 0; corner < 8; corner++) for (let axis = 0; axis < 3; axis++) {
    const point = [0, 1, 2].map((k) => sign(corner, k) * (half[k]! - (k === axis ? 0 : cut)))
    position.push(...point)
    normal.push(...[0, 1, 2].map((k) => (k === axis ? sign(corner, axis) : 0)))
    uv.push(point[(axis + 1) % 3]! + 0.5, point[(axis + 2) % 3]! + 0.5)
  }
  // Коробка выпуклая: треугольник, который смотрит к центру, просто разворачивается.
  const face = (a: number, b: number, c: number) => {
    const p = (i: number, k: number) => position[i * 3 + k]!, u = [0, 1, 2].map((k) => p(b, k) - p(a, k)), v = [0, 1, 2].map((k) => p(c, k) - p(a, k))
    const out = (u[1]! * v[2]! - u[2]! * v[1]!) * (p(a, 0) + p(b, 0) + p(c, 0)) + (u[2]! * v[0]! - u[0]! * v[2]!) * (p(a, 1) + p(b, 1) + p(c, 1)) + (u[0]! * v[1]! - u[1]! * v[0]!) * (p(a, 2) + p(b, 2) + p(c, 2))
    if (out >= 0) index.push(a, b, c); else index.push(a, c, b)
  }
  const quad = (a: number, b: number, c: number, e: number) => { face(a, b, c); face(b, e, c) }
  for (let axis = 0; axis < 3; axis++) {
    const p = 1 << ((axis + 1) % 3), q = 1 << ((axis + 2) % 3), along = 1 << axis
    for (const base of [0, along]) quad(at(base, axis), at(base | p, axis), at(base | q, axis), at(base | p | q, axis))
    // Рёбра вдоль этой оси.
    for (const corner of [0, p, q, p | q]) quad(at(corner, (axis + 1) % 3), at(corner | along, (axis + 1) % 3), at(corner, (axis + 2) % 3), at(corner | along, (axis + 2) % 3))
  }
  for (let corner = 0; corner < 8; corner++) face(at(corner, 0), at(corner, 1), at(corner, 2))
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  return geometry
}

/** Узел трубки: центр и полуоси сечения. */
export type Knot = readonly [x: number, y: number, z: number, a: number, b?: number]
export interface TubeOptions {
  sides?: number
  /** Колец на промежуток между узлами. */
  smooth?: number
  /** Показатель сечения: 2 — эллипс, 3 и больше — скруглённый прямоугольник. */
  square?: number
  /** Глубина складок ткани в долях радиуса. */
  fold?: number
  seed?: number
  side?: readonly [number, number, number]
  capStart?: boolean
  capEnd?: boolean
}
/** Протяжка через узлы со сплайном между ними: рукав, штанина, туловище, лапа. */
export function tube(knots: readonly Knot[], { sides: fineSides = 10, smooth: fineSmooth = 3, square = 2, fold = 0, seed = 0, side, capStart = true, capEnd = true }: TubeOptions = {}) {
  const sides = rough(fineSides, 4), smooth = rough(fineSmooth, 1)
  const path = new THREE.CatmullRomCurve3(knots.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal'), last = knots.length - 1, count = last * smooth, rings: Ring[] = []
  const ease = (from: number, to: number, before: number, after: number, t: number) => {
    // Кубика Эрмита по радиусам: контур без изломов в узлах.
    const m0 = (to - before) / 2, m1 = (after - from) / 2, t2 = t * t, t3 = t2 * t
    return Math.max(0.0005, (2 * t3 - 3 * t2 + 1) * from + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * to + (t3 - t2) * m1)
  }
  const size = (k: number, axis: 3 | 4) => { const knot = knots[Math.max(0, Math.min(last, k))]!; return (axis === 4 ? knot[4] : knot[3]) ?? knot[3] }
  for (let i = 0; i <= count; i++) {
    const k = Math.min(last - 1, Math.floor(i / smooth)), t = i / smooth - k, { x, y, z } = path.getPoint(i / count), along = i / count
    const radius = (axis: 3 | 4) => ease(size(k, axis), size(k + 1, axis), size(k - 1, axis), size(k + 2, axis), t)
    const shape = (angle: number) => {
      const round = square === 2 ? 1 : 1 / Math.pow(Math.abs(Math.cos(angle)) ** square + Math.abs(Math.sin(angle)) ** square, 1 / square)
      return round * (1 + fold * (Math.sin(angle * 3 + seed + along * 11) * 0.6 + Math.sin(angle * 5 - seed * 1.7 + along * 23) * 0.4))
    }
    rings.push({ x, y, z, a: radius(3), b: radius(4), shape })
  }
  return loft(rings, { sides, capStart, capEnd, ...(side ? { side: new THREE.Vector3(...side) } : {}) })
}
