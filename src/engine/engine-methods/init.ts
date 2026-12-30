import { audio } from '../audio'
import { spawnHarborSigns } from '../harbor/signs'
import { spawnHomeFixtures } from '../home/fixtures'
import { spawnMineWorksite } from '../subsurface/worksite'
import * as THREE from 'three'
import { softPoints } from '../shaders/soft-points'
import { FarTerrain } from '../world/far-terrain'
import { GroundCover } from '../world/ground-cover/cover'
import { G } from '../../game/store'
import { X } from '../ctx'
import { clearActorSpatialIndex } from '../actors/spatial-index'
import type { Engine } from '../engine'
import { DYN, MAX_LIGHTS, QUALITY } from '../engine-config'
import { CSM_STORAGE_KEY, CsmSun, activateCsm, csmEnabled } from '../shadow-csm'
import { startWebGPUProbe } from '../webgpu-probe'
import { registerKtx2Renderer } from '../../utils/decoders'
import type { Chunk } from '../world/chunk'
import { despawnChunk, spawnSpec } from '../interact'
import { Physics } from '../physics'
import { VM_TUNE, createPlayer, initViewModel } from '../player'
import { WorldRenderPipeline } from '../render-pipeline'
import { Atmosphere, MegaManager, World } from '../world'
import { LightBudget } from '../world/light-budget'
import { CHUNK, SEED } from '../terrain/config'
import { mat } from '../materials'
import { CaveLayer, VOLUME_CAVES_STORAGE_KEY, volumeCavesEnabled } from '../volume/world-caves'
import { EROSION_STORAGE_KEY, startErosionIfEnabled } from '../geography/erosion-runtime'
import { FAR_EDGE } from '../world/far-terrain'
import { startSubmarine, SUBMARINE_STORAGE_KEY } from '../vehicles/submarine/runtime'
import { startHelicopter, HELICOPTER_STORAGE_KEY } from '../vehicles/helicopter/runtime'
import { createErosionWorker } from '../geography/erosion-worker-factory'
import type { ErosionWorkerLike } from '../geography/erosion-worker-client'
import { chunkEntrances, setCaveEntrancesActive } from '../volume/entrance-world'
import { VolumeMeshWorkerClient, type MeshWorkerLike } from '../volume/mesh-worker-client'
import { createMeshWorker } from '../volume/mesh-worker-factory'
function storedFlag(): string | null {
  try {
    return localStorage.getItem(VOLUME_CAVES_STORAGE_KEY)
  } catch {
    return null
  }
}

function* chunkActivationTasks(c: Chunk) {
  yield () => spawnMineWorksite(c.cx, c.cz, c.key)
  yield () => spawnHarborSigns(c.cx, c.cz, c.key)
  yield () => spawnHomeFixtures(c.cx, c.cz, c.key)
  for (const spec of c.specs) if (DYN.has(spec.k)) yield () => spawnSpec(spec, c.key)
}

export async function EngineInit(this: Engine, canvas: HTMLCanvasElement): Promise<void> {
  const report = (progress: number, label: string) => this.onLoadingProgress?.(progress, label)
  const yieldToFrame = () => new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => resolve())
    else setTimeout(resolve, 0)
  })
  report(4, 'Подготовка графического контекста')
  this.canvas = canvas
  const s = G().settings
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: s.quality !== 'low', powerPreference: 'high-performance' })
  this.gl2 = renderer.capabilities.isWebGL2
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.15
  renderer.shadowMap.enabled = true
  // PCFSoft: мягкое ядро без радиуса — края теней не «шагают» при ходьбе (привязка в shadow-anchor.ts).
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    this.contextLost = true
    G().note('Потеряна графика (WebGL). Восстановление…', 'bad')
  })
  canvas.addEventListener('webglcontextrestored', () => {
    this.contextLost = false
    G().note('Графика восстановлена', 'good')
  })
  // glTF-текстуры KTX2 транскодируются под расширения именно этого рендерера.
  registerKtx2Renderer(renderer)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(s.fov, 1, 0.08, 6500)
  // Вторая камера только для view-model: у мира FOV 75°, и оружие на близком плане
  // растягивалось в «широкоугольный» клин. 54° даёт правдоподобную геометрию в руках.
  const vmCam = new THREE.PerspectiveCamera(54, 1, 0.01, 6)
  vmCam.rotation.order = 'YXZ'
  vmCam.layers.disableAll()
  vmCam.layers.enable(2)
  X.renderer = renderer
  X.scene = scene
  X.camera = camera
  X.vmCam = vmCam
  X.props = []
  X.actors = []
  clearActorSpatialIndex()
  X.interactables = []
  X.projectiles = []
  X.noises = []
  X.propMods = {}
  X.fxLights = []
  X.fxMeshes = []
  X.lifts = []
  X.doors = []
  X.ts = 1
  X.now = 0
  X.raidAlarm = 0
  report(18, 'Запуск физического движка')
  await yieldToFrame()
  X.phys = await Physics.create()
  const k = X.phys.world.createCharacterController(0.02)
  k.setUp({ x: 0, y: 1, z: 0 })
  k.enableAutostep(0.42, 0.2, false)
  k.enableSnapToGround(0.3)
  k.setMaxSlopeClimbAngle(Math.PI * 0.3)
  k.setMinSlopeSlideAngle(Math.PI * 0.38)
  k.setApplyImpulsesToDynamicBodies(true)
  k.setCharacterMass(80)
  k.setSlideEnabled(true)
  X.ctrl = k
  report(38, 'Сборка атмосферы и освещения')
  await yieldToFrame()
  X.atmo = new Atmosphere(scene, 1024)
  // Каскадные тени за флагом `?csm=1`: драйвер создаётся до первого построения мира,
  // чтобы фабрики материалов успели подключить свои материалы при рождении.
  X.csmSun?.dispose()
  activateCsm(null)
  X.csmSun = null
  if (csmEnabled(globalThis.location?.search ?? '', globalThis.localStorage?.getItem(CSM_STORAGE_KEY) ?? null)) {
    const csm = new CsmSun(scene, camera, { shadowMapSize: QUALITY[s.quality].shadow || 1024 })
    activateCsm(csm)
    X.atmo.attachCsm(csm)
    X.csmSun = csm
  }
  X.world = new World(scene, X.phys)
  X.mega = new MegaManager(scene, X.phys)
  X.far = new FarTerrain(scene)
  X.cover = new GroundCover(scene)
  this.chunkActivations.clear()
  X.caves?.dispose()
  X.caves = null
  const cavesOn = volumeCavesEnabled(globalThis.location?.search ?? '', storedFlag())
  // Эрозия за флагом `?erosion=1`: шлюз построения чанков ждёт участков; по умолчанию выключена.
  // Пул воркеров: до 4 штук, один ядро оставляем главному потоку. Дальний круг ждёт все свои участки.
  startErosionIfEnabled(
    globalThis.location?.search ?? '',
    globalThis.localStorage?.getItem(EROSION_STORAGE_KEY) ?? null,
    {
      chunkSize: CHUNK,
      workers: Math.min(4, Math.max(1, (globalThis.navigator?.hardwareConcurrency ?? 2) - 1)),
      createWorker: () => createErosionWorker() as unknown as ErosionWorkerLike,
    },
    FAR_EDGE,
  )
  // Подлодка включена по умолчанию (выключение: `?submarine=0`): появляется у гавани.
  startSubmarine(globalThis.location?.search ?? '', globalThis.localStorage?.getItem(SUBMARINE_STORAGE_KEY) ?? null)
  // Вертолёт включён по умолчанию (выключение: `?helicopter=0`): появляется на площадке у Приёмной-9.
  startHelicopter(globalThis.location?.search ?? '', globalThis.localStorage?.getItem(HELICOPTER_STORAGE_KEY) ?? null)
  // Входы меняют рельеф, поэтому включаются только вместе с флагом и до первого построения чанков.
  setCaveEntrancesActive(cavesOn)
  if (cavesOn) {
    const client = new VolumeMeshWorkerClient(() => createMeshWorker() as unknown as MeshWorkerLike)
    X.caves = new CaveLayer(client, { seed: SEED, authored: [] }, X.phys, {
      entrancesFor: chunkEntrances,
      material: () => mat('rock'),
      makeMesh: (geometry, material) => {
        const mesh = new THREE.Mesh(geometry, material as THREE.Material)
        mesh.receiveShadow = true
        return mesh
      },
      makeGeometry: (positions, normals, indices) => {
        const geometry = new THREE.BufferGeometry()
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
        geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
        geometry.setIndex(new THREE.BufferAttribute(indices, 1))
        return geometry
      },
      onError: (message) => console.warn('[объёмные пещеры]', message),
    })
  }
  X.world.onActivate = (c) => {
    this.chunkActivations.enqueue(c.key, chunkActivationTasks(c))
    X.caves?.activate(c)
  }
  X.world.onDeactivate = (c) => {
    this.chunkActivations.cancel(c.key)
    despawnChunk(c.key)
    X.caves?.deactivate(c.key)
  }
  // пул источников света: количество постоянно (без перекомпиляции шейдеров)
  for (let i = 0; i < MAX_LIGHTS; i++) {
    const l = new THREE.PointLight(0xffaa55, 0, 30, 1.8)
    scene.add(l)
    this.lamps.push(l)
  }
  X.lightBudget = new LightBudget(scene, this.lamps)
  for (let i = 0; i < 3; i++) {
    const l = new THREE.PointLight(0xffaa55, 0, 28, 1.6)
    scene.add(l)
    X.fxLights.push({ l, t: 0, max: 1, i: 1 })
  }
  this.flash = new THREE.SpotLight(0xfff0d0, 0, 45, 0.55, 0.5, 1.4)
  camera.add(this.flash)
  this.flash.position.set(0.1, -0.1, 0)
  this.flash.target.position.set(0, 0, -10)
  camera.add(this.flash.target)
  // пыль и пепел
  const n = 500,
    pos = new Float32Array(n * 3)
  for (let i = 0; i < n * 3; i++) pos[i] = (Math.random() - 0.5) * 60
  const dg = new THREE.BufferGeometry()
  dg.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  this.dust = new THREE.Points(
    dg,
    softPoints(new THREE.PointsMaterial({ color: 0xd8d0c0, size: 0.07, transparent: true, opacity: 0.45, depthWrite: false }), 2.4),
  )
  this.dust.frustumCulled = false
  scene.add(this.dust)
  report(72, 'Подготовка игрока и камеры')
  await yieldToFrame()
  createPlayer(0, 3, 58)
  initViewModel()
  this.worldPipeline = new WorldRenderPipeline(renderer, scene, camera)
  this.perf.attach(renderer)
  this.applyQuality()
  this.bindEvents()
  ;(window as any).__archon = { X, engine: this, tune: VM_TUNE, G: G, audio }
  // Разведка WebGPU для QA и будущего перехода: только читает возможности браузера,
  // игру не трогает; итог — в __archon.webgpu (см. webgpu-probe.ts).
  void startWebGPUProbe().then((result) => {
    const archon = (window as any).__archon as Record<string, unknown> | undefined
    if (archon) archon.webgpu = result
  })
  report(88, 'Загрузка стартовой сцены')
  await yieldToFrame()
  await this.startTitleBackdrop()
  report(90, 'Подготовка шейдеров')
  await this.warmMaterials()
  this.ready = true
  report(92, 'Сцена готова')
  requestAnimationFrame(this.frame)
}
