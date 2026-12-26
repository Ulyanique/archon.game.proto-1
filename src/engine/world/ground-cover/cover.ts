import * as THREE from 'three'
import { CAPACITY, COVER_KINDS, PATCH, type CoverKind } from './kinds'
import { breeze } from './material'
import { PackedInstances } from './packed'
import { coverPatch, type CoverItem, type CoverPatch } from './placement'

/** Радиус покрова в метрах по качеству; на низком его нет совсем. */
export const COVER_RADIUS = { low: 0, medium: 40, high: 60, ultra: 84 } as const
/** Запас, за которым клетка снимается: у границы она не перестраивается туда-сюда. */
const HOLD = 20
/** Подробные предметы стоят ближе первого расстояния и упрощаются за вторым. */
const FINE_IN = 24, FINE_OUT = 30
/** Время на новые клетки в одном кадре, мс. */
const BUDGET_MS = 1.2

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _spin = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0)
type Pools = Record<CoverKind, PackedInstances>
interface Placed { i: number; j: number; fine: boolean; items: CoverPatch; places: Record<CoverKind, number[]> }

/**
 * Трава, камни, колючка и сучья вокруг игрока: восемь вызовов отрисовки на весь покров — четыре
 * вида вблизи и четыре упрощённых вдали. При движении меняются только пришедшие и ушедшие клетки.
 */
export class GroundCover {
  private fine: Pools | null = null
  private far: Pools | null = null
  private readonly group = new THREE.Group()
  private readonly placed = new Map<string, Placed>()
  private radius = 0
  constructor(private readonly root: THREE.Object3D) {
    this.group.name = 'ground-cover'
    root.add(this.group)
  }
  get patches() { return this.placed.size }
  /** Сколько предметов рисуется вблизи и вдали. */
  get drawn() { const count = (pools: Pools | null) => (pools ? COVER_KINDS.reduce((sum, kind) => sum + pools[kind].used, 0) : 0); return { fine: count(this.fine), far: count(this.far) } }

  /** Буферы пересоздаются только при смене качества. */
  setRadius(radius: number) {
    if (radius === this.radius) return
    this.clear()
    this.radius = radius
    if (!radius) return
    const patches = (reach: number) => Math.ceil((Math.PI * (reach + PATCH * 0.75) ** 2) / PATCH ** 2) + 6
    const pools = (coarse: boolean, reach: number) => Object.fromEntries(COVER_KINDS.map((kind) => {
      const pool = new PackedInstances(kind, coarse, patches(reach) * CAPACITY[kind])
      this.group.add(pool.mesh)
      return [kind, pool]
    })) as Pools
    this.fine = pools(false, FINE_OUT)
    this.far = pools(true, radius + PATCH * 0.75 + HOLD)
  }
  update(x: number, y: number, z: number, time: number, wind: number, budget = BUDGET_MS) {
    this.group.visible = this.radius > 0
    if (!this.radius) return
    breeze.cWind.value.set(time, wind, this.radius)
    breeze.cFeet.value.set(x, y, z, 0.75)
    const reach = this.radius + PATCH * 0.75, until = performance.now() + budget
    const away = (i: number, j: number) => Math.hypot((i + 0.5) * PATCH - x, (j + 0.5) * PATCH - z)
    for (const [key, patch] of this.placed) {
      const d = away(patch.i, patch.j)
      if (d > reach + HOLD) { this.lift(patch); this.placed.delete(key) }
      // Смена подробности: сама расстановка уже посчитана, переписываются только матрицы.
      else if (patch.fine ? d > FINE_OUT : d < FINE_IN) { this.lift(patch); patch.fine = !patch.fine; this.put(patch) }
    }
    const ci = Math.floor(x / PATCH), cj = Math.floor(z / PATCH), span = Math.ceil(reach / PATCH), missing: { i: number; j: number; d: number }[] = []
    for (let j = cj - span; j <= cj + span; j++) for (let i = ci - span; i <= ci + span; i++) {
      const d = away(i, j)
      if (d <= reach && !this.placed.has(`${i},${j}`)) missing.push({ i, j, d })
    }
    missing.sort((a, b) => a.d - b.d)
    for (const { i, j, d } of missing) {
      const patch: Placed = { i, j, fine: d < FINE_IN, items: coverPatch(i, j), places: { grass: [], stone: [], scrub: [], twig: [] } }
      this.put(patch)
      this.placed.set(`${i},${j}`, patch)
      if (performance.now() > until) break
    }
    for (const pools of [this.fine, this.far]) if (pools) for (const kind of COVER_KINDS) pools[kind].flush()
  }
  private put({ items, places, fine }: Placed) {
    const pools = (fine ? this.fine : this.far)!
    for (const kind of COVER_KINDS) for (const item of items[kind]) pools[kind].add(places[kind], place(kind, item), _c.setRGB(item.r, item.g, item.b))
  }
  private lift({ places, fine }: Placed) {
    const pools = (fine ? this.fine : this.far)!
    for (const kind of COVER_KINDS) pools[kind].removeAll(places[kind])
  }
  hide() { this.group.visible = false }
  private clear() {
    for (const pools of [this.fine, this.far]) if (pools) for (const kind of COVER_KINDS) pools[kind].dispose()
    this.fine = this.far = null
    this.placed.clear()
  }
  dispose() {
    this.clear()
    this.radius = 0
    this.root.remove(this.group)
  }
}

/** Камни и сучья ложатся по склону, трава тянется вверх. */
function place(kind: CoverKind, item: CoverItem) {
  _n.set(item.nx, 1, item.nz).normalize()
  _q.setFromUnitVectors(UP, kind === 'grass' ? _n.lerp(UP, 0.7).normalize() : _n).multiply(_spin.setFromAxisAngle(UP, item.turn))
  return _m.compose(_p.set(item.x, item.y - (kind === 'grass' ? 0.02 : 0), item.z), _q, _s.set(item.size, item.size * item.flat, item.size))
}
