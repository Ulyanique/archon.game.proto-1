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
  private shadows = true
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

  private build(c: Chunk) {
    return WorldBuild.call(this, c)
  }

  /** Мерцание огня: масштаб языков, подъём искр и лёгкий поворот. */
  updateFires(dt: number) {
    return WorldUpdateFires.call(this, dt)
  }

  private activatePhys(c: Chunk) {
    return WorldActivatePhys.call(this, c)
  }
  private deactivatePhys(c: Chunk) {
    return WorldDeactivatePhys.call(this, c)
  }
  private dispose(c: Chunk) {
    if (c.phys) this.deactivatePhys(c)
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
        const key = pc + i + ',' + (pz2 + j)
        let c = this.chunks.get(key)
        if (!c) {
          c = new Chunk(pc + i, pz2 + j)
          this.build(c)
          this.chunks.set(key, c)
        }
        if (!c.phys) this.activatePhys(c)
      }
  }
  physReady(px: number, pz: number) {
    const c = this.chunks.get(Math.floor(px / CHUNK) + ',' + Math.floor(pz / CHUNK))
    return !!c && c.phys
  }

  update(px: number, pz: number, budget = 1) {
    const pc = Math.floor(px / CHUNK),
      pr = Math.floor(pz / CHUNK)
    const want: [number, number, number][] = []
    for (let j = -this.viewR; j <= this.viewR; j++)
      for (let i = -this.viewR; i <= this.viewR; i++) {
        const d = Math.hypot(i, j)
        if (d <= this.viewR + 0.4) want.push([pc + i, pr + j, d])
      }
    want.sort((a, b) => a[2] - b[2])
    let built = 0
    for (const [cx, cz, d] of want) {
      const key = cx + ',' + cz
      let c = this.chunks.get(key)
      if (!c) {
        if (built >= budget) continue
        c = new Chunk(cx, cz)
        this.build(c)
        this.chunks.set(key, c)
        built++
      }
      if (d <= this.physR + 0.3 && !c.phys && built <= budget) {
        this.activatePhys(c)
        built++
      }
    }
    for (const [key, c] of this.chunks) {
      const d = Math.hypot(c.cx - pc, c.cz - pr)
      if (d > this.viewR + 1.6) {
        this.dispose(c)
        this.chunks.delete(key)
      } else if (c.phys && d > this.physR + 1.3) this.deactivatePhys(c)
    }
  }

  clearAll() {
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
