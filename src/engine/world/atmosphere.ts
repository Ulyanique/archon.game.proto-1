import { createEnvironmentMaterial } from '../shaders/environment'
import { createSkyMaterial } from '../shaders/sky'
import { createCloudTexture } from '../textures/clouds'
import { AtmosphereUpdate } from './atmosphere-methods/update'
import { AtmosphereRuntime } from './atmosphere-state'
import * as THREE from 'three'
import { X } from '../ctx'
import { mulberry } from '../noise'

// ───────────────────────── Атмосфера ─────────────────────────

export class Atmosphere {
  dome: THREE.Mesh
  stars: THREE.Points
  clouds: THREE.Mesh
  sun = new THREE.DirectionalLight(0xffffff, 1)
  hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.8)
  amb = new THREE.AmbientLight(0x9fb0c0, 0.3)
  fog = new THREE.FogExp2(0x9a9384, 0.0046)
  uniforms = {
    top: { value: new THREE.Color() },
    hor: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    sunCol: { value: new THREE.Color() },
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
    const geo = new THREE.SphereGeometry(1, 32, 16)
    const m = createSkyMaterial(this.uniforms)
    this.dome = new THREE.Mesh(geo, m)
    this.dome.scale.setScalar(4500)
    this.dome.renderOrder = -10
    this.dome.frustumCulled = false
    scene.add(this.dome)
    const sp = new Float32Array(1500 * 3)
    const r = mulberry(99)
    for (let i = 0; i < 1500; i++) {
      const a = r() * 6.283,
        y = 0.05 + r() * 0.95,
        rr = Math.sqrt(1 - y * y)
      sp[i * 3] = Math.cos(a) * rr * 4200
      sp[i * 3 + 1] = y * 4200
      sp[i * 3 + 2] = Math.sin(a) * rr * 4200
    }
    const sg = new THREE.BufferGeometry()
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3))
    this.stars = new THREE.Points(
      sg,
      new THREE.PointsMaterial({
        color: 0xcfe0ff,
        size: 1.8,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0,
        fog: false,
        depthWrite: false,
      }),
    )
    this.stars.frustumCulled = false
    scene.add(this.stars)
    // Тонкие волокна облаков в небе: без них верх кадра — ровная заливка.
    const cloudTex = createCloudTexture()
    // Плоский слой, а не сегмент сферы: у сферы на зените текстура сходится в «круги».
    this.clouds = new THREE.Mesh(
      new THREE.PlaneGeometry(14000, 14000),
      new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, opacity: 0.42, depthWrite: false, fog: false }),
    )
    this.clouds.rotation.x = -Math.PI / 2
    this.clouds.position.y = 2600
    this.clouds.renderOrder = -9
    this.clouds.frustumCulled = false
    scene.add(this.clouds)
    // Процедурная environment-карта: без неё металл (metalness>0) не имеет отражений и
    // превращается в чёрную плиту. Сфера «небо/горизонт/земля» + PMREM стоит ~2 мс на старте.
    try {
      if (!X.renderer || !('autoClear' in X.renderer)) throw new Error('renderer недоступен (тестовый стенд)')
      const pmrem = new THREE.PMREMGenerator(X.renderer)
      const envScene = new THREE.Scene()
      const envGeo = new THREE.SphereGeometry(10, 24, 16)
      const envMat = createEnvironmentMaterial()
      envScene.add(new THREE.Mesh(envGeo, envMat))
      this.envMap = pmrem.fromScene(envScene, 0.04).texture
      scene.environment = this.envMap
      scene.environmentIntensity = 0.55
      pmrem.dispose()
      envGeo.dispose()
      envMat.dispose()
    } catch (e) {
      ;(globalThis as any).__envSkip = String((e as Error)?.message ?? e)
    }
    this.sun.castShadow = true
    this.setShadow(shadowSize)
    const sc = this.sun.shadow.camera as THREE.OrthographicCamera
    sc.left = sc.bottom = -70
    sc.right = sc.top = 70
    sc.near = 1
    sc.far = 400
    this.sun.shadow.bias = -0.0004
    this.sun.shadow.normalBias = 0.05
    scene.add(this.sun, this.sun.target, this.hemi, this.amb)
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
