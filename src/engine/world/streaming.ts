import { physicsChunkBounds } from './physics-footprint'
import { buildTerrain, prepareTerrain } from './chunk-build/terrain'
import { buildRoads } from '../roads/render'
import { buildSubsurface } from '../subsurface/render'
import { WorldActivatePhys } from './streaming-methods/activate-phys'
import { WorldBuild } from './streaming-methods/build'
import { WorldDeactivatePhys } from './streaming-methods/deactivate-phys'
import { WorldUpdateFires } from './streaming-methods/update-fires'
import * as THREE from 'three'
import { Physics } from '../physics'
import { CHUNK } from '../terrain'
import { Chunk } from './chunk'
import { type LampInfo } from './lighting'

export class World {
  chunks = new Map<string, Chunk>()
  viewR = 4
  physR = 2
  onActivate: (c: Chunk) => void = () => {}
  onDeactivate: (c: Chunk) => void = () => {}
  private preparations = new Map<string, { cx: number; cz: number; r: number; priority: number }>()
  private shadows = true
  /** Optional build-phase telemetry for QA; unset in gameplay. */
  buildPhaseObserver: ((chunk: Chunk, phase: string, elapsedMs: number) => void) | null = null
  physicsBuildObserver: ((chunk: Chunk, phase: string, elapsedMs: number) => void) | null = null
  /** @internal Только чтение для построителя чанка. */
  get castsShadows() {
    return this.shadows
  }
  constructor(
    public scene: THREE.Scene,
    public phys: Physics,
  ) {}

  setQuality(viewR: number, shadows: boolean) {
    this.viewR = viewR
    this.shadows = shadows
    for (const c of this.chunks.values())
      c.group.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = shadows && (o.userData.cast ?? false)
      })
  }

  private build(c: Chunk, incremental = false) {
    if (c.rendered) return true
    const complete = WorldBuild.call(this, c, incremental ? 1 : Infinity)
    if (complete) c.rendered = true
    return complete
  }

  /** Prepare only data required by terrain/road/mine collision. Rendering is deferred
   * to the ordinary update budget, so emergency continuity does not also build meshes. */
  private buildPhysicsData(c: Chunk, terrainRowBudget = Infinity, colliderBudget = Infinity) {
    const ox = c.cx * CHUNK,
      oz = c.cz * CHUNK,
      measure = <T>(phase: string, build: () => T): T => {
        const observer = this.physicsBuildObserver
        if (!observer) return build()
        const started = performance.now()
        try {
          return build()
        } finally {
          observer(c, phase, performance.now() - started)
        }
      }
    if (
      !measure('terrain-data', () =>
        terrainRowBudget === Infinity ? (buildTerrain(c, ox, oz, false), true) : prepareTerrain(c, ox, oz, terrainRowBudget),
      )
    )
      return false
    measure('road-data', () => buildRoads(c, false))
    measure('subsurface-data', () => buildSubsurface(c, false))
    return c.phys || measure('activate-colliders', () => this.activatePhys(c, colliderBudget))
  }

  /** Мерцание огня: масштаб языков, подъём искр и лёгкий поворот. */
  updateFires(dt: number) {
    return WorldUpdateFires.call(this, dt)
  }

  private activatePhys(c: Chunk, colliderBudget = Infinity) {
    return WorldActivatePhys.call(this, c, colliderBudget)
  }
  private deactivatePhys(c: Chunk) {
    return WorldDeactivatePhys.call(this, c)
  }
  private dispose(c: Chunk) {
    if (c.phys || c.cols.length) this.deactivatePhys(c)
    this.scene.remove(c.group)
    for (const g of c.geos) g.dispose()
    for (const f of c.fires ?? []) (f.sparks.material as THREE.PointsMaterial).dispose()
  }

  /** синхронно строит окрестность — для старта/телепорта */
  warm(px: number, pz: number, r = 1) {
    const pc = Math.floor(px / CHUNK),
      pz2 = Math.floor(pz / CHUNK)
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++) {
        this.requirePhysicsChunk(pc + i, pz2 + j)
      }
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
      this.build(c)
      this.chunks.set(key, c)
    } else this.build(c)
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
        this.buildPhysicsData(c)
        completed++
      }
    return completed
  }

  /** Pin a small neighbourhood for an active/pending transport. No construction here:
   * rendering and physical activation spend the SAME update budget, in separate phases. */
  preparePhysics(owner: string, px: number, pz: number, r = 1, priority = 2.5) {
    const cx = Math.floor(px / CHUNK),
      cz = Math.floor(pz / CHUNK)
    this.preparations.set(owner, { cx, cz, r, priority })
    for (let z = cz - r; z <= cz + r; z++) for (let x = cx - r; x <= cx + r; x++) if (!this.chunks.get(`${x},${z}`)?.phys) return false
    return true
  }
  cancelPhysicsPreparation(owner: string) {
    this.preparations.delete(owner)
  }

  update(px: number, pz: number, budget = 1) {
    const pc = Math.floor(px / CHUNK),
      pr = Math.floor(pz / CHUNK)
    const want = new Map<string, { cx: number; cz: number; priority: number; physical: boolean }>()
    const pinned = new Set<string>()
    for (let j = -this.viewR; j <= this.viewR; j++)
      for (let i = -this.viewR; i <= this.viewR; i++) {
        const d = Math.hypot(i, j)
        if (d <= this.viewR + 0.4) want.set(`${pc + i},${pr + j}`, { cx: pc + i, cz: pr + j, priority: d, physical: d <= this.physR + 0.3 })
      }
    for (const p of this.preparations.values())
      for (let j = -p.r; j <= p.r; j++)
        for (let i = -p.r; i <= p.r; i++) {
          const cx = p.cx + i,
            cz = p.cz + j,
            key = `${cx},${cz}`,
            old = want.get(key)
          pinned.add(key)
          // Player's immediate physical neighbourhood wins; transport wins over distant scenery.
          want.set(key, { cx, cz, priority: Math.min(old?.priority ?? Infinity, p.priority + Math.hypot(i, j) * 0.1), physical: true })
        }
    const ordered = [...want.values()].sort((a, b) => a.priority - b.priority)
    let spent = 0
    // Collision preparation wins over cosmetic work for every requested physical
    // chunk. Do not spend the only turn rendering chunk A while chunk B remains unsafe.
    for (const { cx, cz, physical } of ordered) {
      if (!physical || spent >= budget) continue
      const key = `${cx},${cz}`
      let c = this.chunks.get(key)
      if (c?.phys) continue
      if (!c) {
        c = new Chunk(cx, cz)
        this.chunks.set(key, c)
      }
      this.buildPhysicsData(c, 16, 16)
      spent++
    }
    // Visual chunks and render promotion use only the remaining shared budget.
    for (const { cx, cz } of ordered) {
      if (spent >= budget) break
      const key = `${cx},${cz}`
      let c = this.chunks.get(key)
      if (!c) {
        c = new Chunk(cx, cz)
        this.chunks.set(key, c)
      }
      if (!c.rendered) {
        this.build(c, true)
        spent++
      }
    }
    for (const [key, c] of this.chunks) {
      const d = Math.hypot(c.cx - pc, c.cz - pr)
      if (pinned.has(key)) continue
      if (d > this.viewR + 1.6) {
        this.dispose(c)
        this.chunks.delete(key)
      } else if ((c.phys || c.cols.length) && d > this.physR + 1.3) this.deactivatePhys(c)
    }
  }

  clearAll() {
    this.preparations.clear()
    for (const c of [...this.chunks.values()]) this.dispose(c)
    this.chunks.clear()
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
