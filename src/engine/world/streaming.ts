import { physicsChunkBounds } from './physics-footprint'
import { COLLIDER_ACTIVATION_SOFT_BUDGET_MS, WorldActivatePhys } from './streaming-methods/activate-phys'
import { WorldBuild, WorldBuildTerrainStage } from './streaming-methods/build'
import { WorldBuildPhysicsData } from './streaming-methods/build-physics'
import { WorldDeactivatePhys } from './streaming-methods/deactivate-phys'
import { effectiveStreamingRadius, planChunkUpdates, type PreparationPin } from './streaming-methods/update-plan'
import { WorldUpdateFires } from './streaming-methods/update-fires'
import * as THREE from 'three'
import { Forest } from '../flora/forest'
import { Physics } from '../physics'
import { CHUNK } from '../terrain'
import { Chunk } from './chunk'
import { type LampInfo } from './lighting'

const PATH_PRIORITY_THRESHOLD = -0.15
const PATH_TERRAIN_ROW_BUDGET = 32
const PATH_ROAD_GEOMETRY_OPERATION_BUDGET = 22
const PATH_COLLIDER_ACTIVATION_SOFT_BUDGET_MS = 8

/**
 * Потолок времени стриминга за кадр в игровом цикле. Прежний бюджет «1 шаг фазы в
 * кадр» означал ~80 секунд на кольцо чанков после телепорта: физика съедала шаг,
 * визуальная постройка не начиналась, пока не готова вся физика кольца. Теперь
 * бюджет — миллисекунды (и конечный лимит шагов для вызывающих из QA), а ближайший
 * чанк достраивается в пределах кадра.
 */
export const STREAM_BUDGET_MS = 3

export class World {
  chunks = new Map<string, Chunk>()
  viewR = 4
  physR = 2
  /** Optional cap for deliberately self-contained locations such as the starter bunker. */
  streamingLimit: number | null = null

  setStreamingLimit(radius: number | null) {
    this.streamingLimit = radius === null ? null : Math.max(0, Math.floor(radius))
    if (this.streamingLimit !== null) this.preparations.clear()
  }

  private get effectiveViewRadius() {
    return effectiveStreamingRadius(this.viewR, this.streamingLimit)
  }
  onActivate: (c: Chunk) => void = () => {}
  onDeactivate: (c: Chunk) => void = () => {}
  private preparations = new Map<string, PreparationPin>()
  private shadows = true
  /** Optional build-phase telemetry for QA; unset in gameplay. */
  buildPhaseObserver: ((chunk: Chunk, phase: string, elapsedMs: number) => void) | null = null
  physicsBuildObserver: ((chunk: Chunk, phase: string, elapsedMs: number) => void) | null = null
  /** @internal Только чтение для построителя чанка. */
  get castsShadows() {
    return this.shadows
  }
  /** Деревья всех загруженных чанков. */
  readonly forest: Forest
  constructor(
    public scene: THREE.Scene,
    public phys: Physics,
  ) {
    this.forest = new Forest(scene)
  }

  setQuality(viewR: number, shadows: boolean) {
    this.viewR = viewR
    this.shadows = shadows
    this.forest.setShadows(shadows)
    for (const c of this.chunks.values())
      c.group.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = shadows && (o.userData.cast ?? false)
      })
  }

  private build(c: Chunk, incremental = false) {
    if (c.rendered) return true
    const complete = WorldBuild.call(this, c, incremental ? 1 : Infinity)
    if (complete) {
      c.rendered = true
      this.forest.add(c.key, c.specs)
    }
    return complete
  }

  /** Мерцание огня: масштаб языков, подъём искр и лёгкий поворот. */
  updateFires(dt: number) {
    return WorldUpdateFires.call(this, dt)
  }

  private activatePhys(c: Chunk, colliderBudget = Infinity, timeBudgetMs = Infinity) {
    return WorldActivatePhys.call(this, c, colliderBudget, timeBudgetMs)
  }
  private deactivatePhys(c: Chunk) {
    return WorldDeactivatePhys.call(this, c)
  }
  private dispose(c: Chunk) {
    this.forest.remove(c.key)
    if (c.phys || c.cols.length) this.deactivatePhys(c)
    this.scene.remove(c.group)
    for (const g of c.geos) g.dispose()
    for (const m of c.materials) m.dispose()
    for (const f of c.fires ?? []) (f.sparks.material as THREE.PointsMaterial).dispose()
  }

  /** Синхронно готовит окрестность для старта/телепорта: физика и террейн —
   * сразу, полная визуальная постройка — стримингом следующих кадров. */
  warm(px: number, pz: number, r = 1) {
    const pc = Math.floor(px / CHUNK),
      pz2 = Math.floor(pz / CHUNK)
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) this.requirePhysicsChunk(pc + i, pz2 + j)
  }
  physReady(px: number, pz: number) {
    const c = this.chunks.get(Math.floor(px / CHUNK) + ',' + Math.floor(pz / CHUNK))
    return !!c && c.phys
  }

  /** Conservative X/Z coverage of a footprint and its next displacement. */
  physicsCoverageReady(px: number, pz: number, radius: number, dx = 0, dz = 0) {
    const { minX, maxX, minZ, maxZ } = physicsChunkBounds(px, pz, radius, dx, dz)
    for (let z = minZ; z <= maxZ; z++) for (let x = minX; x <= maxX; x++) if (!this.chunks.get(`${x},${z}`)?.phys) return false
    return true
  }

  private requirePhysicsChunk(cx: number, cz: number) {
    const key = `${cx},${cz}`
    let c = this.chunks.get(key)
    if (!c) {
      c = new Chunk(cx, cz)
      this.chunks.set(key, c)
    }
    // Синхронно в точке спавна/телепорта нужно только то, без чего нельзя стоять:
    // физические данные с коллайдерами и видимый террейн. Полная визуальная
    // постройка (пропсы, слияния, лампы) остаётся стримингу ближайших кадров —
    // иначе загрузка платит полную цену девяти чанков одним подвисанием.
    WorldBuildPhysicsData.call(this, c)
    WorldBuildTerrainStage.call(this, c)
    if (!c.phys) this.activatePhys(c)
  }

  /** Emergency continuity boundary, NOT the incremental preparation budget.
   * Complete only the current swept footprint, never a whole 3x3 neighbourhood.
   * An already simulated vehicle must not be disabled mid-flight for missing data.
   * Ordinary prefetch should make this a no-op. May cost a synchronous build hitch.
   */
  ensurePhysicsCoverage(px: number, pz: number, radius: number, dx = 0, dz = 0) {
    const { minX, maxX, minZ, maxZ } = physicsChunkBounds(px, pz, radius, dx, dz)
    let completed = 0
    for (let z = minZ; z <= maxZ; z++)
      for (let x = minX; x <= maxX; x++) {
        if (this.chunks.get(`${x},${z}`)?.phys) continue
        const key = `${x},${z}`
        let c = this.chunks.get(key)
        if (!c) {
          c = new Chunk(x, z)
          this.chunks.set(key, c)
        }
        WorldBuildPhysicsData.call(this, c)
        completed++
      }
    return completed
  }

  /** Pin a small neighbourhood around a point. No construction happens in this request. */
  preparePhysics(owner: string, px: number, pz: number, r = 1, priority = 2.5) {
    return this.preparePhysicsPath(owner, px, pz, px, pz, r, priority)
  }

  /** Pin the forecast neighbourhood, while ranking its chunks from near to far along the path. */
  preparePhysicsPath(owner: string, fromX: number, fromZ: number, toX: number, toZ: number, r = 1, priority = 2.5) {
    const cx = Math.floor(toX / CHUNK),
      cz = Math.floor(toZ / CHUNK)
    this.preparations.set(owner, { cx, cz, r, priority, fromX, fromZ, toX, toZ })
    for (let z = cz - r; z <= cz + r; z++) for (let x = cx - r; x <= cx + r; x++) if (!this.chunks.get(`${x},${z}`)?.phys) return false
    return true
  }
  cancelPhysicsPreparation(owner: string) {
    this.preparations.delete(owner)
  }

  update(px: number, pz: number, budget = 1, budgetMs = STREAM_BUDGET_MS) {
    this.stream(px, pz, budget, budgetMs)
    this.forest.update(px, pz)
  }
  private stream(px: number, pz: number, budget: number, budgetMs: number) {
    const pc = Math.floor(px / CHUNK),
      pr = Math.floor(pz / CHUNK)
    const viewRadius = this.effectiveViewRadius
    const physRadius = Math.min(this.physR, viewRadius)
    // A sealed interior must stay bounded even if a distant subsystem has a stale path pin.
    const preparations = this.streamingLimit === null ? this.preparations.values() : []
    const { ordered, pinned } = planChunkUpdates(pc, pr, viewRadius, physRadius, preparations)
    let spent = 0
    // Физика получает первые 60% бюджета, визуал — остаток гарантированно: иначе
    // после телепорта земля не появляется, пока не достроена вся физика кольца.
    const started = performance.now()
    const physDeadline = started + budgetMs * 0.6
    const deadline = started + budgetMs
    const alive = () => spent < budget && performance.now() < physDeadline
    const aliveVisual = () => spent < budget && performance.now() < deadline
    // Collision preparation wins over cosmetic work for every requested physical
    // chunk. Do not spend the only turn rendering chunk A while chunk B remains unsafe.
    // Ближайший чанк достраиваем целиком в пределах бюджета, а не по одному шагу
    // на кадр по кругу: иначе кольцо физически не поспевает за движением.
    outer: for (const { cx, cz, physical, pathPriority } of ordered) {
      if (!physical) continue
      // Нулевой бюджет/истёкший дедлайн не создают чанков вовсе (контракт вызывающих).
      if (spent >= budget || performance.now() >= physDeadline) break
      const key = `${cx},${cz}`
      let c = this.chunks.get(key)
      if (c?.phys) continue
      if (!c) {
        c = new Chunk(cx, cz)
        this.chunks.set(key, c)
      }
      // Each generator step is deterministic; give only near projected chunks a larger
      // segment batch so their exact road data can finish before the approach.
      const pathFocused = pathPriority <= PATH_PRIORITY_THRESHOLD
      // Предохранитель: закрытый шлюз чанка не даёт шагам прогресса — не крутим вечно.
      for (let guard = 0; guard < 512 && !c.phys && alive(); guard++) {
        WorldBuildPhysicsData.call(
          this,
          c,
          pathFocused ? PATH_TERRAIN_ROW_BUDGET : 16,
          16,
          pathFocused ? PATH_ROAD_GEOMETRY_OPERATION_BUDGET : 1,
          pathFocused ? PATH_COLLIDER_ACTIVATION_SOFT_BUDGET_MS : COLLIDER_ACTIVATION_SOFT_BUDGET_MS,
        )
        spent++
      }
      if (!alive()) break outer
    }
    // Visual chunks and render promotion use only the remaining shared budget.
    for (const { cx, cz } of ordered) {
      if (!aliveVisual()) break
      const key = `${cx},${cz}`
      let c = this.chunks.get(key)
      if (!c) {
        c = new Chunk(cx, cz)
        this.chunks.set(key, c)
      }
      for (let guard = 0; guard < 512 && !c.rendered && aliveVisual(); guard++) {
        this.build(c, true)
        spent++
      }
    }
    for (const [key, c] of this.chunks) {
      const d = Math.hypot(c.cx - pc, c.cz - pr)
      if (pinned.has(key)) continue
      if (d > this.effectiveViewRadius + 1.6) {
        this.dispose(c)
        this.chunks.delete(key)
      } else if ((c.phys || c.cols.length) && d > Math.min(this.physR, this.effectiveViewRadius) + 1.3) this.deactivatePhys(c)
    }
  }

  clearAll() {
    this.preparations.clear()
    for (const c of [...this.chunks.values()]) this.dispose(c)
    this.chunks.clear()
  }

  setCircuitEnabled(circuit: string, enabled: boolean) {
    for (const c of this.chunks.values())
      for (const material of c.materials) if (material.userData.circuit === circuit) {
        const emissive = material as THREE.MeshStandardMaterial
        emissive.emissiveIntensity = enabled ? material.userData.circuitIntensity : 0
      }
  }

  lampsNear(x: number, z: number, maxD = 90, y?: number): (LampInfo & { d: number })[] {
    const out: (LampInfo & { d: number })[] = []
    for (const c of this.chunks.values())
      for (const l of c.lamps) {
        // Indoor lamps on another mine level must not consume the finite local light pool.
        if (y !== undefined && l.indoor && Math.abs(l.y - y) > 10) continue
        const d = Math.hypot(l.x - x, l.z - z, y === undefined ? 0 : l.y - y)
        if (d < maxD) out.push({ ...l, d })
      }
    return out.sort((a, b) => a.d - b.d)
  }
}
