import { AdaptiveQuality } from './adaptive-quality'
import { EngineApplyAdaptiveResolution } from './engine-methods/apply-adaptive-resolution'
import { EngineApplyQuality } from './engine-methods/apply-quality'
import { EngineBindEvents } from './engine-methods/bind-events'
import { EngineCloseUI } from './engine-methods/close-u-i'
import { EngineFixedStep } from './engine-methods/fixed-step'
import { EngineExitBunkerToSurface } from './engine-methods/exit-bunker'
import { EngineFrame } from './engine-methods/frame'
import { EngineHud } from './engine-methods/hud'
import { EngineInit } from './engine-methods/init'
import { EngineInteract } from './engine-methods/interact'
import { EngineIsIndoor } from './engine-methods/is-indoor'
import { EngineLoadGame } from './engine-methods/load-game'
import { EngineLock } from './engine-methods/lock'
import { EngineNewGame } from './engine-methods/new-game'
import { EngineOnKey } from './engine-methods/on-key'
import { EngineOpenTab } from './engine-methods/open-tab'
import { EngineQuitToTitle } from './engine-methods/quit-to-title'
import { EngineRender } from './engine-methods/render'
import { EngineRenderViewModel } from './engine-methods/render-view-model'
import { EngineReset } from './engine-methods/reset'
import { EngineResize } from './engine-methods/resize'
import { EngineRespawnAtHome } from './engine-methods/respawn-home'
import { PhotoRig } from './photo/rig'
import { Rescue } from './rescue'
import { EngineResume } from './engine-methods/resume'
import { EngineSaveGame } from './engine-methods/save-game'
import { EngineSnapshot } from './engine-methods/snapshot'
import { EngineStartTitleBackdrop } from './engine-methods/start-title-backdrop'
import { EngineStopTitleBackdrop } from './engine-methods/stop-title-backdrop'
import { EngineSurvival } from './engine-methods/survival'
import { EngineTutorial } from './engine-methods/tutorial'
import { EngineUnlock } from './engine-methods/unlock'
import { EngineUpdateDust } from './engine-methods/update-dust'
import { EngineUpdateLights } from './engine-methods/update-lights'
import { EngineWarmMaterials, EngineWarmWorld } from './engine-methods/warmup'
import { EngineUseAction } from './engine-methods/use-action'
import { EngineWeaponInput } from './engine-methods/weapon-input'
export { QUALITY } from './engine-config'
// Ядро игры: рендерер (WebGL2), игровой цикл с фиксированным шагом физики, освещение, ввод, сохранения
import * as THREE from 'three'
import { type Character } from '../game/rules'
import { standardCharacter } from '../game/creation/default-character'
import { SceneRuntime } from './scene/runtime'
import type { SceneSessionFactory } from './scene/save-state'
import type { SceneDocument } from './scene/types'
import type { ModelLoader } from './scene/view'
import type { LevelDocument } from './level-editor/document'
import { buildLevelScene, disposeLevelScene, registerLevelQuests, spawnLevelBehaviors, stepLevelTriggers, type EditorLevelTrigger } from './level-editor/build-level'
import { applyLevelEnvironment } from './level-editor/environment'
import { despawnChunk } from './interact'
import { X } from './ctx'
import { type TabId } from '../game/store'
import { WorldEvents } from './events'
import { LanternField } from './light/lanterns'
import { StormRuntime } from './weather/runtime'
import { PerfMonitor } from './perf/monitor'
import { WorldRenderPipeline } from './render-pipeline'
import { TitleBackdrop } from './titlebg'
import { World } from './world'
import { ChunkActivationQueue } from './world/chunk-activation-queue'

export class Engine {
  canvas!: HTMLCanvasElement
  worldPipeline?: WorldRenderPipeline
  readonly chunkActivations = new ChunkActivationQueue()
  ready = false
  running = false
  onLoadingProgress?: (progress: number, label: string) => void
  editorLevelDocument: LevelDocument | null = null
  /** Сцена универсального редактора; null — обычный мир игры. */
  sceneRuntime: SceneRuntime | null = null
  /** Ленивая фабрика загрузки авторских сцен: регистрируется play-session без утяжеления стартового бандла. */
  sceneSessionFactory: SceneSessionFactory | null = null
  private editorLevelCleanup: (() => void) | null = null
  private editorLevelTriggers: EditorLevelTrigger[] = []
  last = 0
  lastFrame = 0
  acc = 0
  lamps: THREE.PointLight[] = []
  flash!: THREE.SpotLight
  dust!: THREE.Points
  lightT = 0
  /** Доля пула света для помещений: в здании весь, на улице половина. */
  lightShare = 1
  hudT = 0
  saveT = 0
  gameRecoverySaveT = 0
  interactT = 0
  fpsAcc = 0
  fpsN = 0
  readonly adaptiveQuality = new AdaptiveQuality()
  readonly perf = new PerfMonitor()
  /** Идёт сборка шейдеров нового места: мир не рисуется и не шагает, чтобы первый кадр был уже гладким. */
  warming = false
  warmTicket = 0
  warmed: Promise<void> = Promise.resolve()
  cur: { act: () => void; prompt: string | null } | null = null
  fireQueued = 0
  introRemaining = 0
  eyeY = 1.6
  lastFlag = 0
  uiLock = false
  threatSmooth = 0
  gl2 = true
  contextLost = false
  deathT = 0
  survAcc = 0
  timeAcc = 0

  async init(canvas: HTMLCanvasElement) {
    return EngineInit.call(this, canvas)
  }

  /** Фон титульного экрана: отдельная сцена, живёт только на экране заголовка. */
  titleArtVisible = false
  titleBg?: TitleBackdrop
  /** Игра внутри студии: титульного экрана нет, между запусками ничего не рисуется и не строится. */
  embedded = false
  async startTitleBackdrop() {
    if (this.embedded) return
    return EngineStartTitleBackdrop.call(this)
  }
  stopTitleBackdrop() {
    return EngineStopTitleBackdrop.call(this)
  }

  warmMaterials() {
    return EngineWarmMaterials.call(this)
  }
  warmWorld() {
    EngineWarmWorld.call(this)
  }

  applyQuality() {
    return EngineApplyQuality.call(this)
  }
  applyAdaptiveResolution() {
    return EngineApplyAdaptiveResolution.call(this)
  }
  maxLights = 4

  resize = () => EngineResize.call(this)

  // ───── ввод ─────
  bindEvents() {
    return EngineBindEvents.call(this)
  }
  _f = new THREE.Vector3()
  lock() {
    return EngineLock.call(this)
  }
  unlock() {
    return EngineUnlock.call(this)
  }
  resume() {
    return EngineResume.call(this)
  }

  openTab(tab: TabId) {
    return EngineOpenTab.call(this, tab)
  }
  closeUI() {
    return EngineCloseUI.call(this)
  }

  onKey = (e: KeyboardEvent) => EngineOnKey.call(this, e)
  useAction() {
    return EngineUseAction.call(this)
  }

  // ───── новая игра / загрузка ─────
  newGame(ch: Character) {
    return EngineNewGame.call(this, ch)
  }

  startEditorLevel(document: LevelDocument) {
    this.clearEditorLevelPreview()
    this.editorLevelDocument = document
    this.newGame(standardCharacter())
  }

  /** Запускает любую сцену редактора. Прежняя сцена освобождается до создания новой. */
  restartScene: (() => Promise<void>) | null = null
  async startScene(document: SceneDocument, loadModel: ModelLoader) {
    this.running = false
    this.clearEditorLevelPreview()
    const runtime = new SceneRuntime(document, loadModel)
    await runtime.prepare()
    this.sceneRuntime = runtime
    this.restartScene = () => this.startScene(document, loadModel)
    this.newGame(standardCharacter())
    await this.warmed
  }

  clearEditorLevelScene() {
    this.editorLevelCleanup?.()
    this.editorLevelCleanup = null
    this.editorLevelTriggers = []
  }

  clearEditorLevelPreview() {
    this.clearEditorLevelScene()
    this.editorLevelDocument = null
    this.sceneRuntime?.dispose()
    this.sceneRuntime = null
    this.restartScene = null
  }

  buildEditorLevelPreview(document: LevelDocument) {
    const unregisterQuests = registerLevelQuests(document.quests)
    const restoreEnvironment = applyLevelEnvironment(document.environment)
    try {
      const built = buildLevelScene(document, X.scene, X.phys)
      const chunkKey = `editor-level:${document.name}`
      this.editorLevelCleanup = () => {
        despawnChunk(chunkKey)
        disposeLevelScene(X.scene, X.phys, built)
        unregisterQuests()
        restoreEnvironment()
      }
    } catch (error) {
      unregisterQuests()
      restoreEnvironment()
      throw error
    }
  }

  spawnEditorLevelBehaviors(document: LevelDocument) {
    this.editorLevelTriggers = spawnLevelBehaviors(document).triggers
  }

  stepEditorLevelTriggers() {
    stepLevelTriggers(this.editorLevelTriggers, X.player.pos)
  }

  reset(p: { x: number; y: number; z: number; yaw: number; pitch: number }, propMods: Record<string, [number, number, number]>) {
    return EngineReset.call(this, p, propMods)
  }

  snapshot(inlineDocument = false) {
    return EngineSnapshot.call(this, inlineDocument)
  }
  async saveGame(slot: string) {
    return EngineSaveGame.call(this, slot)
  }
  async loadGame(slot: string, options?: { keepRecoveryActive?: boolean }) {
    return EngineLoadGame.call(this, slot, options ?? {})
  }
  respawnAtHome() {
    return EngineRespawnAtHome.call(this)
  }
  exitBunkerToSurface() {
    return EngineExitBunkerToSurface.call(this)
  }
  quitToTitle() {
    return EngineQuitToTitle.call(this)
  }

  // ───── цикл ─────
  frame = (t: number) => EngineFrame.call(this, t)

  weaponInput(dt: number, ui: boolean) {
    return EngineWeaponInput.call(this, dt, ui)
  }

  fixedStep(dt: number) {
    return EngineFixedStep.call(this, dt)
  }

  survival(dt: number) {
    return EngineSurvival.call(this, dt)
  }

  render(dt: number, alpha: number, ui: boolean) {
    return EngineRender.call(this, dt, alpha, ui)
  }

  /** Оружие рисуется отдельным проходом поверх мира: чистая глубина и свой FOV. */
  renderViewModel() {
    return EngineRenderViewModel.call(this)
  }
  combat = false
  startPos = new THREE.Vector3(0, 0, 58)
  events = new WorldEvents()
  readonly storm = new StormRuntime()
  readonly lanterns = new LanternField()
  readonly rescue = new Rescue()
  readonly photo = new PhotoRig()
  isIndoor() {
    return EngineIsIndoor.call(this)
  }

  updateDust(dt: number) {
    return EngineUpdateDust.call(this, dt)
  }

  updateLights(dt: number) {
    return EngineUpdateLights.call(this, dt)
  }
  assigned: ReturnType<World['lampsNear']> = []

  interact(dt: number) {
    return EngineInteract.call(this, dt)
  }

  /** Обучение: флаги ставятся по факту действия, шаги читает HUD */
  tutorial() {
    return EngineTutorial.call(this)
  }

  hud(dt: number) {
    return EngineHud.call(this, dt)
  }
}

export const engine = new Engine()
