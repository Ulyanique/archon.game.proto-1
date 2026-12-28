import * as THREE from 'three'
import { landAt } from '../../lands'
import { mulberry } from '../../noise'
import { heightAt } from '../../terrain'
import { _e, _m, _p, _q, _s2 } from '../streaming-resources'
import type { StaticBuildContext } from './context'

/** Broad, slightly warped sediment beds give scattered stones a layered silhouette. */
export function rockBedOffset(x: number, y: number, z: number, seed: number): number {
  const warp = 0.2 * Math.sin(x * 1.4 + seed * 5) + 0.18 * Math.cos(z * 1.7 - seed * 3)
  return Math.sin((y + warp) * 7.2 + seed * 1.7) * 0.04
}

/** На сколько нижний край висит над склоном: центр валуна стоит на земле, а подножие — не всегда. */
export function rockGap(x: number, y: number, z: number, r: number, height: (x: number, z: number) => number = heightAt): number {
  // Валун в предпросмотре строится без места в мире: склона под ним нет.
  if (!Number.isFinite(x + y + z)) return 0
  let low = y
  for (let i = 0; i < 8; i++) low = Math.min(low, height(x + Math.cos((i * Math.PI) / 4) * r * 0.85, z + Math.sin((i * Math.PI) / 4) * r * 0.85))
  return y - low
}

/** Заготовка одна на все валуны: точки шара и номер общей вершины для каждого угла треугольника. */
let ball: { position: Float32Array; shared: Uint16Array; count: number } | undefined
function rockBall() {
  if (ball) return ball
  const geometry = new THREE.IcosahedronGeometry(1, 2), position = geometry.attributes.position!.array as Float32Array
  const shared = new Uint16Array(position.length / 3), known = new Map<string, number>()
  for (let i = 0; i < shared.length; i++) {
    const key = [0, 1, 2].map((axis) => Math.round(position[i * 3 + axis]! * 1000)).join()
    if (!known.has(key)) known.set(key, known.size)
    shared[i] = known.get(key)!
  }
  geometry.dispose()
  return (ball = { position, shared, count: known.size })
}

/** Нормали общие у совпавших вершин: рёбра икосаэдра не читаются, сколы рисует рельеф материала. */
function softNormals(geometry: THREE.BufferGeometry, soft: number) {
  geometry.computeVertexNormals()
  const { shared, count } = rockBall(), n = geometry.attributes.normal!.array as Float32Array, sums = new Float32Array(count * 3)
  for (let i = 0; i < shared.length; i++) for (let axis = 0; axis < 3; axis++) sums[shared[i]! * 3 + axis]! += n[i * 3 + axis]!
  for (let i = 0; i < shared.length; i++) {
    const at = i * 3, to = shared[i]! * 3, whole = Math.hypot(sums[to]!, sums[to + 1]!, sums[to + 2]!) || 1
    const x = n[at]! * (1 - soft) + (sums[to]! / whole) * soft, y = n[at + 1]! * (1 - soft) + (sums[to + 1]! / whole) * soft, z = n[at + 2]! * (1 - soft) + (sums[to + 2]! / whole) * soft
    const length = Math.hypot(x, y, z) || 1
    n[at] = x / length; n[at + 1] = y / length; n[at + 2] = z / length
  }
}

/** Валун из той же породы, что земля вокруг: красный у столов, закопчённый на воронках. */
function rockMaterial(x: number, z: number) {
  if (!Number.isFinite(x + z)) return 'rock'
  const land = landAt(x, z)
  return land === 'mesa' ? 'rockRed' : land === 'craters' ? 'rockAsh' : land === 'salt' ? 'rockPale' : 'rock'
}

/** Плоскости скола: валун получает грани и рёбра, а не форму картофелины. */
function facets(seed: number) {
  const random = mulberry(Math.floor(seed * 1e9) || 1)
  return Array.from({ length: 6 }, () => {
    const turn = random() * Math.PI * 2, y = random() * 1.1 - 0.25, flat = Math.sqrt(Math.max(0, 1 - y * y))
    return { x: Math.cos(turn) * flat, y, z: Math.sin(turn) * flat, d: 0.56 + random() * 0.26 }
  })
}

export function buildRock(ctx: StaticBuildContext) {
  const { s, lx, lz, push } = ctx

  const gg = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(rockBall().position.slice(), 3))

  const p = gg.attributes.position as THREE.BufferAttribute
  const uvs = new Float32Array(p.count * 2)
  const beds = new Float32Array(p.count), cuts = facets(s.seed)
  const root = 1 + Math.min(3, rockGap(s.x, s.y, s.z, s.r) / Math.max(0.05, s.r * s.sq * 0.55))

  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const macro = 0.28 * Math.sin(x * 3.1 + s.seed * 9) * Math.cos(z * 2.6 + s.seed * 5)
    const micro = 0.09 * Math.sin(y * 7.3 + x * 5.2 + s.seed * 13) * Math.cos(z * 6.4 - s.seed * 7)
    const f = 0.8 + macro + micro + rockBedOffset(x, y, z, s.seed)
    // Слои считаем до вытягивания подножия, иначе рисунок на склоне растянется.
    beds[i] = y * f * (y < 0 ? 0.85 : 1)
    let px = x * f, py = y * f, pz = z * f
    for (const cut of cuts) { const over = (px * cut.x + py * cut.y + pz * cut.z - cut.d) * 0.82; if (over > 0) { px -= cut.x * over; py -= cut.y * over; pz -= cut.z * over } }
    p.setXYZ(i, px, py * (y < 0 ? 0.85 * root : 1), pz)
  }

  // Cylindrical UVs keep bedding horizontal. Split each triangle's seam locally
  // so interpolation never smears an entire texture across the longitude wrap.
  const tau = Math.PI * 2
  for (let i = 0; i < p.count; i += 3) {
    const u = [0, 1, 2].map((j) => {
      const x = p.getX(i + j), z = p.getZ(i + j)
      return Math.atan2(z, x) / tau + 0.5
    })
    if (Math.max(...u) - Math.min(...u) > 0.5)
      for (let j = 0; j < u.length; j++) if (u[j] < 0.5) u[j] += 1
    // Longitude collapses at the poles; borrow the neighboring arc midpoint
    // instead of letting a single vertex stretch that whole triangle.
    for (let j = 0; j < 3; j++) {
      const x = p.getX(i + j), z = p.getZ(i + j)
      if (Math.hypot(x, z) < 0.32) u[j] = (u[(j + 1) % 3] + u[(j + 2) % 3]) * 0.5
    }
    for (let j = 0; j < 3; j++) {
      uvs[(i + j) * 2] = u[j]
      uvs[(i + j) * 2 + 1] = (beds[i + j]! + 1) * 0.1
    }
  }

  _e.set(0, s.seed * 6.28, 0)
  _q.setFromEuler(_e)
  _m.compose(_p.set(lx, s.y, lz), _q, _s2.set(s.r, s.r * s.sq, s.r))
  gg.applyMatrix4(_m)
  softNormals(gg, 0.75)
  gg.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  push(rockMaterial(s.x, s.z), gg)
}
