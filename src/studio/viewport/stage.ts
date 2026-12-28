import * as THREE from 'three'
import { X } from '../../engine/ctx'
import { registerKtx2Renderer } from '../../utils/decoders'
import { MaterialBaker } from '../../engine/material-graph/bake'
import { WorldRenderPipeline } from '../../engine/render-pipeline/pipeline'
import { applyLook } from '../../engine/scene-look/apply'
import { collectLamps } from '../../engine/scene/lamps'
import { LightPool } from '../../engine/scene/light-pool'
import type { SceneDocument } from '../../engine/scene/types'
import { SceneView } from '../../engine/scene/view'
import { SceneWaterView } from '../../engine/water/scene-water'
import { Atmosphere } from '../../engine/world/atmosphere'
import { loadModelAsset } from '../../project/models'
import { loadActorModel } from '../library/actors'
import { createGrid } from './grid'

export type StageQuality = 'low' | 'medium' | 'high'

/**
 * Рендер студии: та же атмосфера, материалы и постобработка, что в игре.
 * Кадр рисуется только при изменениях — неподвижная студия не грузит видеокарту.
 */
export class Stage {
  readonly renderer: THREE.WebGLRenderer
  readonly scene = new THREE.Scene()
  readonly overlay = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(55, 1, 0.05, 6500)
  readonly view: SceneView
  readonly baker: MaterialBaker
  readonly grid = createGrid()
  private readonly atmosphere: Atmosphere
  private readonly pipeline: WorldRenderPipeline
  private lights: LightPool | null = null
  private water: SceneWaterView | null = null
  private document: SceneDocument | null = null
  private dirty = true
  private frame = 0
  private last = 0
  private readonly resizer: ResizeObserver
  /** Возвращает true, пока камера движется и кадры нужны. */
  onFrame: (dt: number) => boolean = () => false
  /** Правки сцены применяются раз в кадр: десять событий мыши не дают десяти перестроений. */
  onBeforeRender: () => void = () => {}
  onModel: () => void = () => {}
  /** Во время игры студия не рисует и не мешает игре. */
  paused = false
  onRendered: (info: { triangles: number; calls: number }) => void = () => {}

  constructor(readonly canvas: HTMLCanvasElement, private readonly quality: StageQuality) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality === 'low', powerPreference: 'high-performance' })
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.shadowMap.enabled = true
    // Тот же тип теней, что в игре (см. engine-methods/init.ts).
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.info.autoReset = false
    X.renderer = this.renderer
    registerKtx2Renderer(this.renderer)
    X.scene = this.scene
    X.camera = this.camera
    this.atmosphere = new Atmosphere(this.scene, quality === 'low' ? 1024 : 2048)
    X.atmo = this.atmosphere
    this.baker = new MaterialBaker(this.renderer, quality === 'low' ? 256 : 1024)
    this.view = new SceneView({ baker: this.baker, loadModel: loadModelAsset, loadActor: loadActorModel, onModel: () => { this.onModel(); this.invalidate() } })
    this.scene.add(this.view.root)
    this.scene.add(this.grid)
    this.pipeline = new WorldRenderPipeline(this.renderer, this.scene, this.camera)
    this.pipeline.configure(quality)
    this.camera.position.set(9, 6.5, 13)
    this.resizer = new ResizeObserver(() => this.resize())
    this.resizer.observe(canvas.parentElement!)
    this.resize()
    this.frame = requestAnimationFrame(this.tick)
  }

  sync(document: SceneDocument) {
    const previous = this.document
    this.document = document
    this.view.sync(document)
    if (previous?.objects !== document.objects) this.refreshLights()
    if (previous?.look.water !== document.look.water) this.refreshWater(document)
    this.invalidate()
  }
  /** Пул пересоздаётся только при смене числа источников: перетаскивание лампы не перекомпилирует шейдеры. */
  refreshLights() {
    const lamps = collectLamps(this.view, true)
    const next = new LightPool(this.scene, lamps)
    this.lights?.dispose()
    this.lights = next
    this.invalidate()
  }
  private refreshWater(document: SceneDocument) {
    const { water } = document.look
    if (!water) { this.water?.dispose(); this.water = null; return }
    if (this.water) this.water.set(water)
    else this.water = new SceneWaterView(this.scene, water, this.quality)
  }
  invalidate = () => { this.dirty = true }

  private resize() {
    const box = this.canvas.parentElement!.getBoundingClientRect()
    const width = Math.max(1, Math.round(box.width)), height = Math.max(1, Math.round(box.height)), ratio = Math.min(window.devicePixelRatio, 2)
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(width, height, false)
    this.pipeline.resize(width, height, ratio)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    // Изменение размера очищает холст: кадр рисуется сразу, без мигания.
    this.dirty = true
  }
  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick)
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0.016)
    this.last = now
    if (this.paused) return
    if (this.onFrame(dt)) this.dirty = true
    if (this.dirty) { this.dirty = false; this.onBeforeRender(); this.render(dt) }
  }
  render(dt = 0.016) {
    if (this.document) {
      const { look } = this.document
      this.atmosphere.storm = look.storm
      this.atmosphere.update(this.camera.position, look.time, 0, dt)
      applyLook(this.atmosphere, look, this.renderer)
      this.water?.still(this.camera.position, this.atmosphere)
    }
    this.lights?.update(1, this.camera.position)
    this.grid.position.set(Math.round(this.camera.position.x), 0, Math.round(this.camera.position.z))
    this.renderer.info.reset()
    this.pipeline.render(dt)
    const { triangles, calls } = this.renderer.info.render
    const autoClear = this.renderer.autoClear
    this.renderer.autoClear = false
    this.renderer.setRenderTarget(null)
    this.renderer.clearDepth()
    this.renderer.render(this.overlay, this.camera)
    this.renderer.autoClear = autoClear
    this.onRendered({ triangles, calls })
  }
  dispose() {
    cancelAnimationFrame(this.frame)
    this.resizer.disconnect()
    this.lights?.dispose()
    this.water?.dispose()
    this.view.dispose()
    this.baker.dispose()
    this.pipeline.dispose()
    this.renderer.dispose()
  }
}
