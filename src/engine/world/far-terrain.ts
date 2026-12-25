import * as THREE from 'three'
import { landSurface } from '../lands'
import { mat } from '../materials'
import { groundColor, heightAt } from '../terrain'
import { CHUNK } from '../terrain/config'
import { LOAD_MARGIN } from './streaming-methods/update-plan'
import { farGateOpen } from './chunk-gate'

const SECTORS = 160, RINGS = 46
/** Дальняя граница: дальше остаётся меньше процента цвета земли, остальное — воздух. */
export const FAR_EDGE = 4200
/** На сколько внутренний край прячется под настоящие чанки: сетка грубее и может вылезти бугром. */
const TUCK = 5
/** Высот за кадр, мс: полная сетка собирается за десяток кадров и подменяет старую целиком. */
const BUDGET_MS = 1
/** Как часто проверять шлюз, пока он закрыт, мс. */
const CHECK_MS = 500

interface Task { x: number; z: number; inner: number; next: number; heights: Float32Array }

/** Радиусы колец растут в геометрической прогрессии: вблизи шаг мелкий, у горизонта — сотни метров. */
export const ringRadius = (ring: number, inner: number) => inner * (FAR_EDGE / inner) ** (ring / (RINGS - 1))

/**
 * Расстояние от середины чанка игрока до ближайшего незагруженного чанка. Круг загрузки составлен
 * из квадратов, и край у него ступенчатый: сетка, начатая дальше этой точки, оставит сквозную щель.
 */
export function loadedRadius(view: number) {
  let nearest = Infinity
  for (let j = 0; j <= view + 1; j++) for (let i = 0; i <= view + 1; i++)
    if (Math.hypot(i, j) > view + LOAD_MARGIN) nearest = Math.min(nearest, Math.hypot(Math.max(0, i - 0.5), Math.max(0, j - 0.5)))
  return nearest * CHUNK
}

/**
 * Рельеф за краем загруженных чанков: та же высота и тот же цвет земли, что вблизи, на одной
 * кольцевой сетке. Холмы видны за километры и остаются на месте, когда до них доезжаешь.
 */
export class FarTerrain {
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>
  private task: Task | null = null
  private built: { x: number; z: number; inner: number } | null = null
  /** Шлюз закрыт: сетку не строим, а проверяем его не чаще раза в CHECK_MS (проверка ставит участки в очередь). */
  private waiting = false
  private nextCheck = 0
  constructor(private readonly root: THREE.Object3D) {
    const count = SECTORS * RINGS, geometry = new THREE.BufferGeometry(), index = new Uint32Array(SECTORS * (RINGS - 1) * 6)
    for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2], ['land', 4]] as const)
      geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * size), size))
    let at = 0
    for (let ring = 0; ring < RINGS - 1; ring++) for (let sector = 0; sector < SECTORS; sector++) {
      const next = (sector + 1) % SECTORS, a = ring * SECTORS + sector, b = ring * SECTORS + next, c = a + SECTORS, d = b + SECTORS
      index.set([a, b, c, b, d, c], at)
      at += 6
    }
    geometry.setIndex(new THREE.BufferAttribute(index, 1))
    this.mesh = new THREE.Mesh(geometry, mat('ground'))
    this.mesh.name = 'far-terrain'
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    // Контактные тени за полкилометра не видны, а нормали дальней сетки стоили бы второго прохода.
    this.mesh.userData.contactAO = false
    root.add(this.mesh)
  }
  get ready() { return !!this.built }

  /** `view` — радиус загруженных чанков. Сетка обновляется, когда игрок перешёл в соседний чанк. */
  update(px: number, pz: number, view: number, budget = BUDGET_MS) {
    const inner = loadedRadius(view)
    const x = (Math.floor(px / CHUNK) + 0.5) * CHUNK, z = (Math.floor(pz / CHUNK) + 0.5) * CHUNK
    const { built, task } = this
    this.mesh.visible = !!built
    // Шлюз (эрозия): пока участки круга не готовы, сетка не строится; старая остаётся видимой.
    if (!task && (!built || this.waiting || built.x !== x || built.z !== z)) {
      const now = performance.now()
      if (now < this.nextCheck) return
      this.nextCheck = now + CHECK_MS
      if (!farGateOpen(x, z)) {
        this.waiting = true
        return
      }
    }
    this.waiting = false
    const stale = !built || built.inner !== inner || built.x !== x || built.z !== z
    if (stale && !task) this.task = { x, z, inner, next: 0, heights: new Float32Array(SECTORS * RINGS) }
    if (!this.task) return
    // После переноса далеко в сторону недостроенная сетка уже не о том месте.
    if (Math.hypot(this.task.x - px, this.task.z - pz) > CHUNK * 4) this.task = { x, z, inner, next: 0, heights: this.task.heights }
    if (this.sample(this.task, budget)) {
      this.publish(this.task)
      this.task = null
    }
  }
  private sample(task: Task, budget: number) {
    const total = SECTORS * RINGS, until = performance.now() + budget
    while (task.next < total) {
      const ring = Math.floor(task.next / SECTORS), angle = ((task.next % SECTORS) / SECTORS) * Math.PI * 2, r = ringRadius(ring, task.inner)
      task.heights[task.next++] = heightAt(task.x + Math.cos(angle) * r, task.z + Math.sin(angle) * r)
      if ((task.next & 31) === 0 && performance.now() > until) return false
    }
    return true
  }
  private publish({ x, z, inner, heights }: Task) {
    const { geometry } = this.mesh, rgb: [number, number, number] = [0, 0, 0], normal = new THREE.Vector3()
    const position = geometry.getAttribute('position') as THREE.BufferAttribute, normals = geometry.getAttribute('normal') as THREE.BufferAttribute
    const colors = geometry.getAttribute('color') as THREE.BufferAttribute, uv = geometry.getAttribute('uv') as THREE.BufferAttribute, land = geometry.getAttribute('land') as THREE.BufferAttribute
    const height = (ring: number, sector: number) => heights[Math.max(0, Math.min(RINGS - 1, ring)) * SECTORS + ((sector + SECTORS) % SECTORS)]!
    for (let ring = 0; ring < RINGS; ring++) {
      const r = ringRadius(ring, inner), tuck = TUCK * Math.max(0, 1 - (r - inner) / (CHUNK * 1.4))
      const radial = ringRadius(Math.min(RINGS - 1, ring + 1), inner) - ringRadius(Math.max(0, ring - 1), inner), around = (r * Math.PI * 4) / SECTORS
      for (let sector = 0; sector < SECTORS; sector++) {
        const at = ring * SECTORS + sector, angle = (sector / SECTORS) * Math.PI * 2, cos = Math.cos(angle), sin = Math.sin(angle)
        const wx = x + cos * r, wz = z + sin * r, h = heights[at]!
        const slopeR = (height(ring + 1, sector) - height(ring - 1, sector)) / radial, slopeA = (height(ring, sector + 1) - height(ring, sector - 1)) / around
        normal.set(-(slopeR * cos - slopeA * sin), 1, -(slopeR * sin + slopeA * cos)).normalize()
        position.setXYZ(at, wx - x, h - tuck, wz - z)
        normals.setXYZ(at, normal.x, normal.y, normal.z)
        groundColor(wx, wz, h, Math.hypot(slopeR, slopeA) / 2, rgb)
        colors.setXYZ(at, rgb[0], rgb[1], rgb[2])
        uv.setXY(at, wx / 9, wz / 9)
        landSurface(wx, wz, land.array as Float32Array, at * 4)
      }
    }
    for (const attribute of [position, normals, colors, uv, land]) attribute.needsUpdate = true
    this.mesh.position.set(x, 0, z)
    this.built = { x, z, inner }
    this.mesh.visible = true
  }
  hide() { this.mesh.visible = false }
  dispose() {
    this.root.remove(this.mesh)
    this.mesh.geometry.dispose()
    this.built = this.task = null
  }
}
