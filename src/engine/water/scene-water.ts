import * as THREE from 'three'
import type { Quality } from '../../game/store'
import { X } from '../ctx'
import type { SceneWater } from '../scene/types'
import type { Atmosphere } from '../world/atmosphere'
import { animateWater } from './render'
import { SEA_SEGMENTS, SeaSurface } from './sea'
import { setSceneWater, settleWaves, stepWaves } from './state'
import { waterView } from './view'

const DOWN = new THREE.Vector3(0, -1, 0), UP = new THREE.Vector3(0, 1, 0)
/** Глубже этого дно не ищем: вода считается бездонной. */
const DEEPEST = 60

/** Поверхность воды авторской сцены. Общая для игры и студии: в обеих автор видит одно и то же. */
export class SceneWaterView {
  readonly surface: SeaSurface
  constructor(parent: THREE.Object3D, private water: SceneWater, quality: Quality) {
    this.surface = new SeaSurface(parent, { level: water.level, coast: false, look: water, segments: SEA_SEGMENTS[quality] })
  }
  set(water: SceneWater) {
    this.water = water
    this.surface.set(water.level, water)
  }
  /** Неподвижный снимок для студии, где кадр рисуется только при правках. */
  still(camera: THREE.Vector3, atmosphere: Atmosphere) {
    settleWaves(24, this.water.waves)
    animateWater(24, atmosphere)
    this.surface.update(camera)
  }
  dispose() { this.surface.dispose() }
}

/** Вода в игре: дно находит физика, уровень может меняться логикой (прилив, затопление). */
export class SceneWaterRuntime {
  private readonly view: SceneWaterView
  private level: number
  private track: { from: number; to: number; time: number; seconds: number } | null = null
  private readonly from = new THREE.Vector3()
  constructor(parent: THREE.Object3D, private readonly water: SceneWater, quality: Quality) {
    this.level = water.level
    this.view = new SceneWaterView(parent, water, quality)
    this.publish()
    settleWaves(0, water.waves)
  }
  private publish() { setSceneWater({ level: this.level, bottom: (x, z) => this.bottom(x, z) }) }
  private cast(x: number, z: number, direction: THREE.Vector3) {
    return X.phys.raycast(this.from.set(x, this.level + 0.02, z), direction, DEEPEST, undefined, (collider) => X.phys.owners.get(collider.handle)?.kind === 'static')
  }
  /** Внутри острова и под листом рельефа воды нет; под мостом над бездной — есть. */
  private bottom(x: number, z: number) {
    const below = this.cast(x, z, DOWN)
    if (below) return below.backface ? null : below.point.y
    return this.cast(x, z, UP)?.backface ? null : this.level - DEEPEST
  }
  get currentLevel() { return this.level }
  setLevel(level: number) {
    if (!Number.isFinite(level)) return
    this.track = null
    this.level = level
    this.view.set({ ...this.water, level: this.level })
    this.publish()
  }
  moveTo(level: number, seconds: number) { this.track = { from: this.level, to: level, time: 0, seconds: Math.max(0, seconds) } }
  step(dt: number) {
    stepWaves(dt, this.water.waves)
    const { track } = this
    if (!track) return
    track.time += dt
    const t = track.seconds > 0 ? Math.min(1, track.time / track.seconds) : 1
    this.level = track.from + (track.to - track.from) * t
    if (t >= 1) this.track = null
    this.view.set({ ...this.water, level: this.level })
    this.publish()
  }
  render(camera: THREE.Vector3, atmosphere: Atmosphere) {
    animateWater(X.now, atmosphere)
    this.view.surface.update(camera)
    waterView(atmosphere, camera)
  }
  dispose() {
    this.view.dispose()
    setSceneWater(undefined)
  }
}
