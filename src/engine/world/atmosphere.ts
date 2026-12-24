import * as THREE from 'three'
import { buildAtmosphereClouds } from './atmosphere-build/clouds'
import { buildAtmosphereDome } from './atmosphere-build/dome'
import { buildAtmosphereEnvironment } from './atmosphere-build/environment'
import { buildAtmosphereLighting } from './atmosphere-build/lighting'
import { buildAtmosphereStars } from './atmosphere-build/stars'
import { AtmosphereUpdate } from './atmosphere-methods/update'
import { AtmosphereRuntime } from './atmosphere-state'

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
  }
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
    buildAtmosphereDome.call(this, scene)
    buildAtmosphereStars.call(this, scene)
    buildAtmosphereClouds.call(this, scene)
    buildAtmosphereEnvironment.call(this, scene)
    buildAtmosphereLighting.call(this, scene, shadowSize)
  }
  setShadow(size: number) {
    this.sun.castShadow = size > 0
    if (size > 0) {
      this.sun.shadow.mapSize.set(size, size)
      this.sun.shadow.map?.dispose()
      this.sun.shadow.map = null
    }
  }

  update(cam: THREE.Vector3, hours: number, rad: number, dt: number) {
    return AtmosphereUpdate.call(this, cam, hours, rad, dt)
  }
}
