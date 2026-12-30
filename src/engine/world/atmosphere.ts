import * as THREE from 'three'
import { buildAtmosphereClouds } from './atmosphere-build/clouds'
import { buildAtmosphereDome } from './atmosphere-build/dome'
import { buildAtmosphereEnvironment } from './atmosphere-build/environment'
import { buildAtmosphereLighting } from './atmosphere-build/lighting'
import { buildAtmosphereStars } from './atmosphere-build/stars'
import { AtmosphereUpdate } from './atmosphere-methods/update'
import { AtmosphereRuntime } from './atmosphere-state'
import { shadowHalfSpanForSize, shadowTexelMeters } from '../shadow-anchor'
import type { CsmDriver } from '../shadow-csm'
import { installAir, syncAir } from '../shaders/air'
import { noiseMap } from '../textures/noise-map'
import { clearHaze } from './air-density'

// До первой сборки любого шейдера: туман всех материалов становится общим воздухом.
installAir()

// ───────────────────────── Атмосфера ─────────────────────────

export class Atmosphere {
  dome!: THREE.Mesh
  stars!: THREE.Points
  clouds!: THREE.Mesh
  sun = new THREE.DirectionalLight(0xffffff, 1)
  hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.8)
  amb = new THREE.AmbientLight(0x9fb0c0, 0.3)
  fog = new THREE.FogExp2(0x9a9384, 0.0046)
  uniforms = {
    top: { value: new THREE.Color() },
    hor: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    sunCol: { value: new THREE.Color() },
    /** Тот же объект цвета, что у тумана: небо у горизонта и туман не расходятся. */
    haze: { value: this.fog.color },
    moonDir: { value: new THREE.Vector3(0, 1, 0) },
    /** Видимость луны и дальних хребтов, 0–1. */
    moon: { value: 0 },
    ridges: { value: 1 },
    noiseMap: { value: noiseMap() },
  }
  /** Облака: свет и воздух те же, что у купола, ветер и затянутость свои. */
  sky = {
    sunDir: this.uniforms.sunDir,
    sunCol: this.uniforms.sunCol,
    haze: this.uniforms.haze,
    drift: { value: new THREE.Vector2(0.37, 0.12) },
    cover: { value: 0.3 },
  }
  /** Дымка на метр у земли, высота её основания и доля цвета неба в тумане. */
  haze = clearHaze()
  hazeBase = 0
  skyFog = 1
  night = 0
  envMap?: THREE.Texture
  elev = 1
  fogCol = new THREE.Color()
  /** @internal Состояние, общее для модулей поведения этого экземпляра. */
  readonly runtime = new AtmosphereRuntime()
  storm = 0
  constructor(
    public scene: THREE.Scene,
    shadowSize: number,
  ) {
    scene.fog = this.fog
    // Сцен с атмосферой бывает две — титул и мир: значения воздуха берёт та, что рисуется.
    scene.onBeforeRender = () => syncAir(this)
    buildAtmosphereDome.call(this, scene)
    buildAtmosphereStars.call(this, scene)
    buildAtmosphereClouds.call(this, scene)
    buildAtmosphereEnvironment.call(this, scene)
    buildAtmosphereLighting.call(this, scene, shadowSize)
  }
  /** Полуохват камеры тени, метры: та же величина, что получает shadowAnchor в update. */
  shadowHalfSpan = 70
  /**
   * Каскадный драйвер теней (shadow-csm.ts), когда включён флаг `?csm=1`.
   * Солнце остаётся носителем вычисленного цвета и силы, но не светит само:
   * свет дают каскады с теми же значениями, иначе сцена осветилась бы дважды.
   */
  csm: CsmDriver | null = null
  attachCsm(driver: CsmDriver | null) {
    this.csm = driver
    if (driver) {
      this.sun.castShadow = false
      this.sun.visible = false
    }
  }
  setShadow(size: number) {
    if (this.csm) {
      this.csm.setShadowSize(size)
      return
    }
    this.sun.castShadow = size > 0
    if (size > 0) {
      this.sun.shadow.mapSize.set(size, size)
      this.sun.shadow.map?.dispose()
      this.sun.shadow.map = null
      // Охват и нормальное смещение — от размера карты: тексель мельче на старших профилях,
      // а normalBias остаётся долей текселя (≈0,75), а не фиксированными сантиметрами.
      const span = (this.shadowHalfSpan = shadowHalfSpanForSize(size))
      const sc = this.sun.shadow.camera as THREE.OrthographicCamera
      sc.left = sc.bottom = -span
      sc.right = sc.top = span
      sc.updateProjectionMatrix()
      this.sun.shadow.bias = -0.0004
      this.sun.shadow.normalBias = shadowTexelMeters(size) * 0.75
    }
  }

  update(cam: THREE.Vector3, hours: number, rad: number, dt: number) {
    return AtmosphereUpdate.call(this, cam, hours, rad, dt)
  }
}
