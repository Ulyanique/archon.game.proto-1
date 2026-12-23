import * as THREE from 'three'
import { setupLevelEditorDocking } from './level-editor-docking'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import { createLevelObjectVisual } from '../src/engine/level-editor/build-level'
import { isLevelDocument, isRuntimeModelComponent, MAX_LEVEL_LIGHTS, PRIMITIVE_MODELS } from '../src/engine/level-editor/document'
import type { EditorModel, LevelAudio, LevelBehavior, LevelDocument, LevelEnvironment, LevelLogicGraph, LevelLogicNode, LevelLogicNodeType, LevelMaterial, LevelNpcProfile, LevelObject, LevelQuest, LevelStartState, Vec3Tuple } from '../src/engine/level-editor/document'
import { isModelDocument, type ModelDocument } from '../src/engine/level-editor/model-document'
import { inspectProceduralModelPatch, type ProceduralModelPatchReport } from '../src/engine/level-editor/source-patch'
import { currentProceduralModelRevision, migrateProceduralModelPatch } from '../src/engine/level-editor/source-patch-migrations'
import { QUESTS, LORE, NPCS, SHOPS, TERMINALS, type Eff, type TermAction, type TermDef, type TermEntry } from '../src/game/story'
import { ENEMIES, ITEMS } from '../src/game/data'
import { DIALOGUES } from '../src/game/story'
import { FACTIONS, SKILLS } from '../src/game/rules'
import { GAME_MODEL_PREVIEWS, loadRuntimeModelPreview, runtimeModelPreviewInfo } from './level-editor-model-catalog'
import { createEditorHistory, type EditorHistorySnapshot } from './level-editor-history'
import { createLevelEditorRecoveryStore, isEditorRecoverySnapshot, type EditorRecoverySnapshot } from './level-editor-recovery'
import { boundsSupportSpawn, positionObjectOnSurface, snapPlacementPoint, wallSegmentTransform } from '../src/engine/level-editor/placement'
import { createDefaultBlueprintNode, createLegacyTriggerGraph, hasReachableBlueprintAction } from '../src/engine/level-editor/blueprint-graph'
import { EFFECT_FIELD_LABELS, EFFECT_TYPES, ENEMY_OPTIONS, INTERACTIVE_OPTIONS, ITEM_OPTIONS, KIT_MODELS, MODEL_LABELS, NPC_OPTIONS, defaultEffect, effectFieldOptions } from './level-editor-catalogs'
import { runtimeAssetPlacement } from './level-editor-runtime-placement'
import { createWallOpening, isValidWallOpenings, snapPointToWallNetwork, wallEndpointExtensions, wallEndpointProfiles } from '../src/engine/level-editor/wall'

const modelPicker = document.querySelector<HTMLSelectElement>('#model-picker')!
const assetBrowser = document.querySelector<HTMLDivElement>('#asset-browser')!
const assetSearch = document.querySelector<HTMLInputElement>('#asset-search')!
const assetCategory = document.querySelector<HTMLSelectElement>('#asset-category')!
const listElement = document.querySelector<HTMLDivElement>('#object-list')!
const objectSearch = document.querySelector<HTMLInputElement>('#object-search')!
const objectFilter = document.querySelector<HTMLSelectElement>('#object-filter')!
const inspectorElement = document.querySelector<HTMLDivElement>('#inspector-content')!
const levelSelect = document.querySelector<HTMLSelectElement>('#levels')!
const levelSearch = document.querySelector<HTMLInputElement>('#level-search')!
const refreshLevelsButton = document.querySelector<HTMLButtonElement>('#refresh-levels')!
const levelName = document.querySelector<HTMLInputElement>('#level-name')!
const saveState = document.querySelector<HTMLSpanElement>('#save-state')!
const viewport = document.querySelector<HTMLDivElement>('#viewport')!
const spawnFields = document.querySelector<HTMLDivElement>('#spawn-fields')!
const environmentEditorElement = document.querySelector<HTMLDivElement>('#environment-editor')!
const startStateEditorElement = document.querySelector<HTMLDivElement>('#start-state-editor')!
const audioEditorElement = document.querySelector<HTMLDivElement>('#audio-editor')!
const materialEditorElement = document.querySelector<HTMLDivElement>('#material-editor')!
const blueprintEditorElement = document.querySelector<HTMLDivElement>('#blueprint-editor')!
const questEditorElement = document.querySelector<HTMLDivElement>('#quest-editor')!
const editorGridVisible = document.querySelector<HTMLInputElement>('#editor-grid-visible')!
const editorGridStep = document.querySelector<HTMLSelectElement>('#editor-grid-step')!
const editorAxesVisible = document.querySelector<HTMLInputElement>('#editor-axes-visible')!
const editorGroundVisible = document.querySelector<HTMLInputElement>('#editor-ground-visible')!
const wallToolOptions = document.querySelector<HTMLDivElement>('#wall-tool-options')!
const wallHeightInput = document.querySelector<HTMLInputElement>('#wall-height')!
const wallThicknessInput = document.querySelector<HTMLInputElement>('#wall-thickness')!
const openLevelEnvironment = document.querySelector<HTMLButtonElement>('#open-level-environment')!

const EDITOR_SCENE_VIEW_KEY = 'archon.level-editor.scene-view.v1'
type EditorSceneViewSettings = { grid: boolean; axes: boolean; ground: boolean; gridStep: number; wallHeight: number; wallThickness: number }
type EditorSceneVisibilitySetting = 'grid' | 'axes' | 'ground'
function loadEditorSceneViewSettings(): EditorSceneViewSettings {
  try {
    const value = JSON.parse(window.localStorage.getItem(EDITOR_SCENE_VIEW_KEY) ?? 'null') as Partial<EditorSceneViewSettings> | null
    const supportedSteps = [0.25, 0.5, 1, 2, 5]
    return {
      grid: value?.grid !== false,
      axes: value?.axes !== false,
      ground: value?.ground !== false,
      gridStep: supportedSteps.includes(value?.gridStep ?? 1) ? value?.gridStep ?? 1 : 1,
      wallHeight: typeof value?.wallHeight === 'number' && Number.isFinite(value.wallHeight) && value.wallHeight >= 0.2 && value.wallHeight <= 20 ? value.wallHeight : 3,
      wallThickness: typeof value?.wallThickness === 'number' && Number.isFinite(value.wallThickness) && value.wallThickness >= 0.05 && value.wallThickness <= 2 ? value.wallThickness : 0.2,
    }
  } catch { return { grid: true, axes: true, ground: true, gridStep: 1, wallHeight: 3, wallThickness: 0.2 } }
}
const editorSceneView = loadEditorSceneViewSettings()

const scene = new THREE.Scene()
const defaultEditorBackground = new THREE.Color('#0b0c0d')
const defaultEditorFog = new THREE.Fog('#0b0c0d', 35, 120)
const previewFog = new THREE.FogExp2('#9a9384', 0.0046)
scene.background = defaultEditorBackground.clone()
scene.fog = defaultEditorFog
const camera = new THREE.PerspectiveCamera(52, 1, 0.05, 500)
camera.position.set(12, 10, 14)
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.05
viewport.prepend(renderer.domElement)
const editorRecoveryStore = createLevelEditorRecoveryStore({
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
  removeItem: (key) => window.localStorage.removeItem(key),
})
let recoveryReady = false
let recoveryRestoring = false
let recoveryTimer = 0
let recoveryRevision = 0
let recoverySavedAt = 0
let recoveryWriteQueue: Promise<void> = Promise.resolve()
let recoveryWriteFailed = false
let recoveryPending = false
let recoveryReadError: string | null = null
const orbit = new OrbitControls(camera, renderer.domElement)
orbit.target.set(0, 1, 0)
orbit.enableDamping = true
orbit.dampingFactor = 0.08
orbit.addEventListener('end', scheduleEditorRecoverySave)
const transform = new TransformControls(camera, renderer.domElement)
transform.setSize(0.8)
const snapToggle = document.querySelector<HTMLInputElement>('#snap-toggle')!
const translationSnapStep = document.querySelector<HTMLSelectElement>('#snap-translation-step')!
const rotationSnapStep = document.querySelector<HTMLSelectElement>('#snap-rotation-step')!
const transformSpaceToggle = document.querySelector<HTMLButtonElement>('#transform-space')!
let transformSpace: 'local' | 'world' = 'local'
const applySnap = () => {
  transform.setTranslationSnap(snapToggle.checked ? Number(translationSnapStep.value) : null)
  transform.setRotationSnap(snapToggle.checked ? THREE.MathUtils.degToRad(Number(rotationSnapStep.value)) : null)
  transform.setScaleSnap(snapToggle.checked ? 0.1 : null)
  scheduleEditorRecoverySave()
}
const applyTransformSpace = () => {
  transform.setSpace(transformSpace)
  transformSpaceToggle.textContent = transformSpace === 'local' ? 'Локальные оси' : 'Мировые оси'
  transformSpaceToggle.setAttribute('aria-pressed', String(transformSpace === 'world'))
  scheduleEditorRecoverySave()
}
snapToggle.addEventListener('change', applySnap)
translationSnapStep.addEventListener('change', applySnap)
rotationSnapStep.addEventListener('change', applySnap)
transformSpaceToggle.addEventListener('click', () => {
  transformSpace = transformSpace === 'local' ? 'world' : 'local'
  applyTransformSpace()
})
applySnap()
applyTransformSpace()
scene.add(transform.getHelper())
transform.addEventListener('dragging-changed', (event) => { orbit.enabled = !event.value })
function createEditorGrid(step: number) {
  const helper = new THREE.GridHelper(100, Math.round(100 / step), '#8e9165', '#424d47')
  ;(helper.material as THREE.Material).transparent = true
  ;(helper.material as THREE.Material).opacity = 0.38
  return helper
}
let grid = createEditorGrid(editorSceneView.gridStep)
grid.visible = editorSceneView.grid
viewport.dataset.gridVisible = String(editorSceneView.grid)
viewport.dataset.gridStep = String(editorSceneView.gridStep)
scene.add(grid)
const axes = new THREE.AxesHelper(1.2)
axes.visible = editorSceneView.axes
viewport.dataset.axesVisible = String(editorSceneView.axes)
scene.add(axes)
const hemi = new THREE.HemisphereLight('#e4e8dc', '#48524d', 2.0)
scene.add(hemi)
const ambient = new THREE.AmbientLight('#9fb0c0', 0.3)
scene.add(ambient)
const sun = new THREE.DirectionalLight('#fff0d1', 3.0)
sun.position.set(-8, 18, 9)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.camera.left = -30
sun.shadow.camera.right = 30
sun.shadow.camera.top = 30
sun.shadow.camera.bottom = -30
scene.add(sun)
const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ color: '#303633', roughness: 0.92 }))
ground.rotation.x = -Math.PI / 2
ground.position.y = -0.025
ground.receiveShadow = true
ground.name = 'editor-ground'
ground.visible = editorSceneView.ground
viewport.dataset.groundVisible = String(editorSceneView.ground)
scene.add(ground)
let wallToolActive = false
let wallAnchor: Vec3Tuple | null = null
let wallHoverPoint: Vec3Tuple | null = null
const wallPreview = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#d4d7d1', roughness: 0.75, transparent: true, opacity: 0.42, depthWrite: false }))
wallPreview.name = 'editor-wall-preview'
wallPreview.visible = false
wallPreview.raycast = () => {}
scene.add(wallPreview)
const raycaster = new THREE.Raycaster()
const pointer = new THREE.Vector2()
const boxHelper = new THREE.BoxHelper(new THREE.Object3D(), '#edb347')
boxHelper.visible = false
scene.add(boxHelper)
const spawnMarker = new THREE.Group()
spawnMarker.name = 'editor:player-spawn-marker'
const spawnRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 32), new THREE.MeshStandardMaterial({ color: '#e5ae4c', emissive: '#b37520', emissiveIntensity: 0.7 }))
spawnRing.rotation.x = Math.PI / 2
const spawnArrow = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 8), new THREE.MeshStandardMaterial({ color: '#f0cf7b', emissive: '#ce9a34', emissiveIntensity: 0.55 }))
spawnArrow.rotation.x = -Math.PI / 2
spawnArrow.position.set(0, 0.16, -0.22)
spawnMarker.add(spawnRing, spawnArrow)
scene.add(spawnMarker)

let documentState: LevelDocument = { version: 1, name: 'starter-bunker', spawn: [0, 0, 0], objects: [] }
let activeLevelName = ''
let availableLevelNames: string[] = []
let levelLoadRequest = 0
function questCatalog() {
  return { ...QUESTS, ...Object.fromEntries((documentState.quests ?? []).map((quest) => [quest.id, quest])) }
}
let selectedQuestId: string | null = null
let selectedMaterialId: string | null = null
let selectedId: string | null = null
let isolatedObjectId: string | null = null
let activeTool: 'translate' | 'rotate' | 'scale' = 'translate'
let pendingGraphSource: { id: string; output: 'exec' | 'true' | 'false' } | null = null
let dirty = false
let idCounter = 1
const roots = new Map<string, THREE.Group>()
const wallVisualExtensions = new Map<string, { start: number; end: number; joinProfiles: { start?: [number, number]; end?: [number, number] } }>()
const history = createEditorHistory<LevelDocument>(copyDocument)
let modelPreviewActive = false
let modelPreviewRoot: THREE.Object3D | null = null
const modelPreviewCache = new Map<string, { root: THREE.Object3D; release?: () => void }>()
let modelPreviewRequest = 0
let modelPreviewSnapshot: {
  background: THREE.Scene['background']
  fog: THREE.Scene['fog']
  visibility: Map<THREE.Object3D, boolean>
  cameraPosition: THREE.Vector3
  cameraNear: number
  cameraFar: number
  orbitTarget: THREE.Vector3
} | null = null
let modelAuthoringActive = false
let modelAuthoringSnapshot: {
  document: LevelDocument
  roots: Map<string, THREE.Group>
  selectedId: string | null
  selectedQuestId: string | null
  selectedMaterialId: string | null
  isolatedObjectId: string | null
  activeTool: 'translate' | 'rotate' | 'scale'
  dirty: boolean
  history: EditorHistorySnapshot<LevelDocument>
  levelName: string
  saveText: string
  saveColor: string
  background: THREE.Scene['background']
  fog: THREE.Scene['fog']
  visibility: Map<THREE.Object3D, boolean>
  cameraPosition: THREE.Vector3
  cameraNear: number
  cameraFar: number
  orbitTarget: THREE.Vector3
} | null = null
let modelAuthoringName = ''
let modelAuthoringOriginalName = ''
let modelAuthoringSourceId: ModelDocument['source'] | undefined
let modelAuthoringSourceRelease: (() => void) | undefined
let modelAuthoringSourceRoot: THREE.Object3D | undefined
let modelSourceStoredRevision = 0
let modelSourceRenamedAnchors: Array<{ from: string; to: string }> = []
const modelSourceComponentTemplates = new Map<string, THREE.Object3D>()
const sourcePatchReviewButton = document.querySelector<HTMLButtonElement>('#source-patch-review-button')!
const sourcePatchReviewDialog = document.querySelector<HTMLDialogElement>('#source-patch-review-dialog')!
const sourcePatchReviewSummary = document.querySelector<HTMLParagraphElement>('#source-patch-review-summary')!
const sourcePatchReviewList = document.querySelector<HTMLDivElement>('#source-patch-review-list')!

editorGridVisible.checked = editorSceneView.grid
editorGridStep.value = String(editorSceneView.gridStep)
editorAxesVisible.checked = editorSceneView.axes
editorGroundVisible.checked = editorSceneView.ground
wallHeightInput.value = String(editorSceneView.wallHeight)
wallThicknessInput.value = String(editorSceneView.wallThickness)
function persistWallToolSettings() {
  const height = Number(wallHeightInput.value)
  const thickness = Number(wallThicknessInput.value)
  if (!Number.isFinite(height) || height < 0.2 || height > 20 || !Number.isFinite(thickness) || thickness < 0.05 || thickness > 2) {
    wallHeightInput.value = String(editorSceneView.wallHeight)
    wallThicknessInput.value = String(editorSceneView.wallThickness)
    setStatus('Размер стены: высота 0,2–20 м, толщина 0,05–2 м', true)
    return
  }
  editorSceneView.wallHeight = height
  editorSceneView.wallThickness = thickness
  try { window.localStorage.setItem(EDITOR_SCENE_VIEW_KEY, JSON.stringify(editorSceneView)) }
  catch { setStatus('Параметры стен не сохранены в этом браузере', true) }
  updateWallPreview(wallHoverPoint)
}
wallHeightInput.addEventListener('change', persistWallToolSettings)
wallThicknessInput.addEventListener('change', persistWallToolSettings)
function setEditorSceneVisibility(key: EditorSceneVisibilitySetting, object: THREE.Object3D, visible: boolean) {
  editorSceneView[key] = visible
  viewport.dataset[`${key}Visible`] = String(visible)
  const recoveryVisibility = modelPreviewSnapshot?.visibility ?? modelAuthoringSnapshot?.visibility
  if (recoveryVisibility) { recoveryVisibility.set(object, visible); object.visible = false }
  else object.visible = visible
  try { window.localStorage.setItem(EDITOR_SCENE_VIEW_KEY, JSON.stringify(editorSceneView)) }
  catch { setStatus('Настройка вида не сохранена в этом браузере', true) }
  scheduleEditorRecoverySave()
}
editorGridVisible.addEventListener('change', () => setEditorSceneVisibility('grid', grid, editorGridVisible.checked))
editorAxesVisible.addEventListener('change', () => setEditorSceneVisibility('axes', axes, editorAxesVisible.checked))
editorGroundVisible.addEventListener('change', () => setEditorSceneVisibility('ground', ground, editorGroundVisible.checked))
editorGridStep.addEventListener('change', () => {
  const nextStep = Number(editorGridStep.value)
  if (![0.25, 0.5, 1, 2, 5].includes(nextStep)) { editorGridStep.value = String(editorSceneView.gridStep); return }
  const previousGrid = grid
  scene.remove(previousGrid)
  previousGrid.geometry.dispose()
  ;(Array.isArray(previousGrid.material) ? previousGrid.material : [previousGrid.material]).forEach((material) => material.dispose())
  grid = createEditorGrid(nextStep)
  editorSceneView.gridStep = nextStep
  viewport.dataset.gridStep = String(nextStep)
  const recoveryVisibility = [modelPreviewSnapshot?.visibility, modelAuthoringSnapshot?.visibility].filter((value): value is Map<THREE.Object3D, boolean> => value !== undefined)
  for (const visibility of recoveryVisibility) { visibility.delete(previousGrid); visibility.set(grid, editorSceneView.grid) }
  grid.visible = recoveryVisibility.length ? false : editorSceneView.grid
  scene.add(grid)
  try { window.localStorage.setItem(EDITOR_SCENE_VIEW_KEY, JSON.stringify(editorSceneView)) }
  catch { setStatus('Настройка вида не сохранена в этом браузере', true) }
  scheduleEditorRecoverySave()
})
openLevelEnvironment.addEventListener('click', () => document.querySelector<HTMLButtonElement>('[data-panel-toggle="panel-lighting"]')?.click())

type AssetBrowserItem = EditorModel | (string & {})
const modelOptions: EditorModel[] = [...PRIMITIVE_MODELS, ...KIT_MODELS, 'barrel', 'crate', 'pointLight', 'spotLight']
let assetOptions: AssetBrowserItem[] = [...modelOptions, ...GAME_MODEL_PREVIEWS.map((asset) => asset.id)]
const modelAssemblyCache = new Map<string, ModelDocument>()
let selectedAsset: AssetBrowserItem = 'box'
const addModelButton = document.querySelector<HTMLButtonElement>('#add-model')!
const addSelectedAssetButton = document.querySelector<HTMLButtonElement>('#add-selected-asset')!
const deleteSelectedObjectButton = document.querySelector<HTMLButtonElement>('#delete-selected-object')!
function syncAddSelectedAssetButton() { addSelectedAssetButton.disabled = addModelButton.disabled }
const previewModelButton = document.querySelector<HTMLButtonElement>('#preview-model')!
const closeModelPreviewButton = document.querySelector<HTMLButtonElement>('#close-model-preview')!
for (const model of modelOptions) {
  const option = document.createElement('option')
  option.value = model
  option.textContent = MODEL_LABELS[model] ?? model
  modelPicker.append(option)
}
function isEditorModelAsset(model: AssetBrowserItem): model is EditorModel { return modelOptions.includes(model as EditorModel) }
function isAssemblyAsset(model: AssetBrowserItem): boolean { return model.startsWith('assembly:') && modelAssemblyCache.has(model.slice('assembly:'.length)) }
function canPlaceAsset(model: AssetBrowserItem): boolean {
  return isEditorModelAsset(model) || !modelAuthoringActive && (isAssemblyAsset(model) || runtimeAssetPlacement(model) !== null)
}
function assetLabel(model: AssetBrowserItem) { return isAssemblyAsset(model) ? modelAssemblyCache.get(model.slice('assembly:'.length))!.name : MODEL_LABELS[model] ?? runtimeModelPreviewInfo.get(model)?.label ?? model }
function modelCategory(model: AssetBrowserItem): string {
  if (isAssemblyAsset(model)) return 'kit'
  const gameAsset = runtimeModelPreviewInfo.get(model)
  if (gameAsset) return gameAsset.category === 'actor' ? 'actors' : gameAsset.category === 'weapon' ? 'weapons' : gameAsset.category === 'furniture' ? 'furniture' : gameAsset.category === 'device' ? 'devices' : gameAsset.category === 'prop' ? 'props' : 'vehicle'
  if (PRIMITIVE_MODELS.includes(model as typeof PRIMITIVE_MODELS[number])) return 'primitive'
  if (model === 'pointLight' || model === 'spotLight') return 'light'
  if (model === 'barrel' || model === 'crate') return 'props'
  return 'kit'
}
const assetCategoryLabels: Record<string, string> = {
  primitive: 'Примитив', props: 'Предметы и декор', light: 'Освещение', kit: 'Игровой набор',
  vehicle: 'Транспорт', actors: 'Актор', weapons: 'Оружие', furniture: 'Мебель', devices: 'Устройство',
}
const assetViewToggle = document.querySelector<HTMLButtonElement>('#asset-view-toggle')!
assetBrowser.dataset.view = 'grid'
function renderAssetBrowser() {
  const query = assetSearch.value.trim().toLocaleLowerCase('ru')
  const category = assetCategory.value
  const filtered = assetOptions.filter((model) => {
    const label = assetLabel(model)
    return (category === 'all' || modelCategory(model) === category) && `${label} ${model}`.toLocaleLowerCase('ru').includes(query)
  })
  assetBrowser.replaceChildren()
  const count = document.querySelector<HTMLElement>('#asset-count')
  if (count) count.textContent = `${filtered.length} / ${assetOptions.length}`
  for (const model of filtered) {
    const canPlaceInLevel = canPlaceAsset(model)
    const label = assetLabel(model)
    const item = document.createElement('button')
    item.type = 'button'; item.className = `asset-card${selectedAsset === model ? ' selected' : ''}`; item.draggable = canPlaceInLevel
    item.setAttribute('aria-label', canPlaceInLevel ? `${label}, ${assetCategoryLabels[modelCategory(model)] ?? 'Модель'}, перетащить в сцену` : `${label}, ${assetCategoryLabels[modelCategory(model)] ?? 'Модель'}, предпросмотр модели`)
    item.setAttribute('aria-pressed', String(selectedAsset === model))
    item.dataset.model = model
    const categoryName = modelCategory(model)
    const icon = document.createElement('span'); icon.className = `asset-icon asset-icon-${categoryName}`
    icon.textContent = categoryName === 'vehicle' ? '▰' : categoryName === 'actors' ? '◉' : categoryName === 'weapons' ? '⌁' : model === 'pointLight' ? '✦' : model === 'spotLight' ? '◉' : model === 'box' ? '▧' : model === 'cylinder' ? '◍' : model === 'sphere' ? '●' : '⬡'
    const details = document.createElement('span'); details.className = 'asset-details'
    const name = document.createElement('span'); name.className = 'asset-name'; name.textContent = label
    const meta = document.createElement('small'); meta.className = 'asset-meta'; meta.textContent = assetCategoryLabels[categoryName] ?? 'Модель'
    details.append(name, meta)
    item.append(icon, details)
    item.addEventListener('click', () => {
      selectedAsset = model
      if (isEditorModelAsset(model)) modelPicker.value = model
      addModelButton.disabled = modelPreviewActive || !canPlaceInLevel
      syncAddSelectedAssetButton()
      renderAssetBrowser()
      scheduleEditorRecoverySave()
    })
    item.addEventListener('dblclick', () => modelPreviewActive || !canPlaceInLevel ? openModelPreview(model) : addAsset(model))
    if (canPlaceInLevel) item.addEventListener('dragstart', (event) => { event.dataTransfer?.setData('application/x-archon-model', model); if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy' })
    assetBrowser.append(item)
  }
  if (!filtered.length) { const empty = document.createElement('div'); empty.className = 'asset-empty'; empty.textContent = query ? 'Ничего не найдено. Измените поиск или категорию.' : 'В этой категории пока нет объектов.'; assetBrowser.append(empty) }
}
assetViewToggle.addEventListener('click', () => {
  const list = assetBrowser.dataset.view !== 'list'
  assetBrowser.dataset.view = list ? 'list' : 'grid'
  assetViewToggle.setAttribute('aria-pressed', String(list))
  assetViewToggle.title = list ? 'Переключить на карточки' : 'Переключить на строки'
  assetViewToggle.textContent = list ? '▦' : '☷'
})
assetSearch.addEventListener('input', renderAssetBrowser)
assetCategory.addEventListener('change', renderAssetBrowser)
modelPicker.addEventListener('change', () => { if (modelPicker.value) selectedAsset = modelPicker.value as EditorModel; renderAssetBrowser() })
previewModelButton.addEventListener('click', () => openModelPreview(selectedAsset))
document.querySelector<HTMLButtonElement>('#edit-runtime-model')!.addEventListener('click', () => {
  const sourceId = selectedAsset === 'vehicle:buggy' || selectedAsset === 'vehicle:boat' ? selectedAsset : null
  const source = sourceId ? modelPreviewCache.get(sourceId)?.root : undefined
  if (!sourceId || !source) { setStatus('Дождитесь загрузки исходной модели', true); return }
  const model: ModelDocument = {
    version: 1, name: sourceId === 'vehicle:buggy' ? 'buggy-custom' : 'boat-custom', source: { id: sourceId, revision: currentProceduralModelRevision(sourceId) },
    parts: source.children.filter((component) => isRuntimeModelComponent(sourceId, component.name)).map((component) => ({
      id: component.name.replace(/[^a-zA-Z0-9_-]/g, '-'), name: component.name, model: 'box', runtimeComponent: component.name,
      position: component.position.toArray() as Vec3Tuple, rotation: [component.rotation.x, component.rotation.y, component.rotation.z], scale: component.scale.toArray() as Vec3Tuple,
    })),
  }
  if (!isModelDocument(model)) { setStatus('Компоненты runtime-модели не прошли проверку схемы', true); return }
  closeModelPreview()
  void startModelAuthoring(model.name, model)
})
document.querySelector<HTMLButtonElement>('#new-model-assembly')!.addEventListener('click', () => void startModelAuthoring('new-model'))
document.querySelector<HTMLButtonElement>('#open-model-assembly')!.addEventListener('click', () => void loadModelAssembly())
document.querySelector<HTMLButtonElement>('#save-model-assembly')!.addEventListener('click', () => void saveModelAssembly())
const closePreview = () => window.dispatchEvent(new CustomEvent(modelAuthoringActive ? 'archon-close-model-authoring' : 'archon-close-model-preview'))
closeModelPreviewButton.addEventListener('click', closePreview)
document.querySelector<HTMLButtonElement>('#close-model-assembly')!.addEventListener('click', closePreview)
document.querySelector<HTMLButtonElement>('#model-preview-return')!.addEventListener('click', closePreview)
document.querySelector<HTMLInputElement>('#model-assembly-name')!.addEventListener('change', (event) => {
  if (!modelAuthoringActive) return
  const name = (event.currentTarget as HTMLInputElement).value.trim()
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(name)) { (event.currentTarget as HTMLInputElement).value = modelAuthoringName; setStatus('Имя модели: латиница, цифры, _ или -', true); return }
  if (name !== modelAuthoringName) { modelAuthoringName = name; dirty = true; setStatus('Изменено имя модели · сохраните сборку'); document.querySelector<HTMLElement>('#model-preview-name')!.textContent = `Редактор модели · ${name}`; scheduleEditorRecoverySave() }
})
renderAssetBrowser()

function setStatus(message: string, error = false) {
  saveState.textContent = message
  saveState.style.color = error ? '#dedede' : '#a5a5a5'
}
function updateEditorStatus() {
  const object = documentState.objects.find((item) => item.id === selectedId)
  const selection = document.querySelector<HTMLElement>('#status-selection')
  const tool = document.querySelector<HTMLElement>('#status-tool')
  const transformStatus = document.querySelector<HTMLElement>('#status-transform')
  const count = document.querySelector<HTMLElement>('#status-object-count')
  const deleteButton = document.querySelector<HTMLButtonElement>('#delete-selected-object')
  if (deleteButton) deleteButton.disabled = !object
  if (selection) selection.textContent = object ? `${object.name} · ${object.assembly ? `Сборка: ${object.assembly.name}` : objectModelLabel(object)} · ${object.id}` : 'ничего не выбрано'
  if (tool) tool.textContent = ({ translate: 'Перемещение · W', rotate: 'Вращение · E', scale: 'Масштаб · R' } as const)[activeTool]
  if (transformStatus) {
    const vec = (values: Vec3Tuple) => values.map((value) => Number(value).toFixed(2)).join('  ')
    transformStatus.textContent = object ? `P ${vec(object.position)} · R ${vec(object.rotation)} · S ${vec(object.scale)}` : 'P 0.00  0.00  0.00'
    transformStatus.title = object ? `Позиция ${object.position.join(', ')} · Поворот ${object.rotation.join(', ')} · Масштаб ${object.scale.join(', ')}` : ''
  }
  if (count) {
    const n = documentState.objects.length
    count.textContent = `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'объект' : n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? 'объекта' : 'объектов'}`
  }
}
function setToolMode(mode: 'translate' | 'rotate' | 'scale') {
  const selected = documentState.objects.find((object) => object.id === selectedId)
  if (mode === 'scale' && selected && (selected.behavior || selected.model === 'pointLight' || selected.model === 'spotLight')) {
    setStatus('Масштаб игровой роли задаётся в инспекторе', true)
    return
  }
  activeTool = mode
  transform.setMode(mode)
  updateEditorStatus()
  scheduleEditorRecoverySave()
}
function copyDocument(doc = documentState): LevelDocument { return JSON.parse(JSON.stringify(doc)) as LevelDocument }
function setRecoveryIndicator(state: 'pending' | 'saved' | 'error', text: string) {
  const indicator = document.querySelector<HTMLElement>('.recovery-indicator')
  const label = document.querySelector<HTMLElement>('#recovery-state')
  if (indicator) indicator.dataset.state = state
  if (label) label.textContent = text
  if (indicator) indicator.title = text
}
function createRecoverySnapshot(): EditorRecoverySnapshot {
  const modelMode = modelAuthoringActive && modelAuthoringSnapshot !== null
  const workspace = document.body.dataset.workspaceMode
  const workspaceMode = workspace === 'level' || workspace === 'models' || workspace === 'model-edit' || workspace === 'materials' || workspace === 'logic' ? workspace : 'models'
  recoverySavedAt = Math.max(Date.now(), recoverySavedAt + 1)
  const levelDocument = modelMode ? modelAuthoringSnapshot!.document : documentState
  const levelHistory = modelMode ? modelAuthoringSnapshot!.history : history.snapshot()
  const levelWorkingName = modelMode ? modelAuthoringSnapshot!.levelName : levelName.value
  const levelView = modelMode ? {
    selectedId: modelAuthoringSnapshot!.selectedId, selectedQuestId: modelAuthoringSnapshot!.selectedQuestId,
    selectedMaterialId: modelAuthoringSnapshot!.selectedMaterialId, isolatedObjectId: modelAuthoringSnapshot!.isolatedObjectId,
    activeTool: modelAuthoringSnapshot!.activeTool,
    cameraPosition: modelAuthoringSnapshot!.cameraPosition.toArray() as Vec3Tuple,
    cameraTarget: modelAuthoringSnapshot!.orbitTarget.toArray() as Vec3Tuple,
  } : { selectedId, selectedQuestId, selectedMaterialId, isolatedObjectId, activeTool, cameraPosition: camera.position.toArray() as Vec3Tuple, cameraTarget: orbit.target.toArray() as Vec3Tuple }
  return {
    schemaVersion: 1, savedAt: recoverySavedAt, mode: modelMode ? 'model' : 'level', workspaceMode,
    activeLevelName, workingName: modelMode ? modelAuthoringName : levelName.value,
    document: copyDocument(), levelDocument: copyDocument(levelDocument), levelWorkingName, levelView, dirty,
    levelDirty: modelMode ? modelAuthoringSnapshot!.dirty : dirty,
    ...(modelMode && modelAuthoringSourceId ? { modelSource: modelAuthoringSourceId } : {}),
    selectedId, selectedQuestId, selectedMaterialId, isolatedObjectId, selectedAsset,
    assetSearch: assetSearch.value, assetCategory: assetCategory.value, activeTool, transformSpace,
    snapEnabled: snapToggle.checked, translationSnapStep: translationSnapStep.value, rotationSnapStep: rotationSnapStep.value,
    cameraPosition: camera.position.toArray() as Vec3Tuple, cameraTarget: orbit.target.toArray() as Vec3Tuple,
    history: history.snapshot(), levelHistory,
  }
}
function persistEditorRecoveryNow() {
  if (!recoveryReady || recoveryRestoring) return Promise.resolve()
  if (recoveryTimer) window.clearTimeout(recoveryTimer)
  recoveryTimer = 0
  const revision = ++recoveryRevision
  let snapshot: EditorRecoverySnapshot
  try { snapshot = createRecoverySnapshot() }
  catch (error) { setRecoveryIndicator('error', `Не удалось сформировать черновик: ${error instanceof Error ? error.message : 'ошибка'}`); return Promise.resolve() }
  recoveryPending = true
  setRecoveryIndicator('pending', 'Сохранение черновика…')
  recoveryWriteQueue = recoveryWriteQueue.catch(() => {}).then(async () => {
    try {
      await editorRecoveryStore.save(snapshot)
      recoveryWriteFailed = false
      if (revision === recoveryRevision) { recoveryPending = false; setRecoveryIndicator('saved', 'Черновик восстановим') }
    } catch (error) {
      recoveryWriteFailed = true
      if (revision === recoveryRevision) { recoveryPending = false; setRecoveryIndicator('error', `Нет автосохранения: ${error instanceof Error ? error.message : 'ошибка хранилища'}`) }
    }
  })
  return recoveryWriteQueue
}
function scheduleEditorRecoverySave() {
  if (!recoveryReady || recoveryRestoring) return
  if (recoveryTimer) window.clearTimeout(recoveryTimer)
  recoveryPending = true
  recoveryTimer = window.setTimeout(() => { void persistEditorRecoveryNow() }, 300)
  setRecoveryIndicator('pending', 'Изменения · сохранение черновика…')
}
function changed() { dirty = true; setStatus(modelAuthoringActive ? 'Есть несохранённые изменения модели' : 'Есть несохранённые изменения'); updateEditorStatus(); renderQuestEditor(); renderEnvironmentEditor(); renderStartStateEditor(); renderAudioEditor(); renderMaterialEditor(); renderBlueprintGraph(); renderSourcePatchReview(); scheduleEditorRecoverySave() }

function renderSourcePatchReview() {
  if (!modelAuthoringActive || !modelAuthoringSourceId || !modelAuthoringSourceRoot) {
    sourcePatchReviewButton.hidden = true
    return
  }
  const sourceId = modelAuthoringSourceId.id
  const report: ProceduralModelPatchReport = inspectProceduralModelPatch(modelAuthoringSourceRoot, sourceId, documentState.objects, documentState.materials)
  const conflicts = new Set([...report.missing, ...report.ambiguous, ...report.duplicateOverrides])
  const conflictCount = documentState.objects.filter((part) => part.runtimeComponent && conflicts.has(part.runtimeComponent)).length
  sourcePatchReviewButton.hidden = false
  sourcePatchReviewButton.textContent = `Сверить исходник · ${conflictCount ? `!${conflictCount}` : report.differences.length}`
  sourcePatchReviewButton.setAttribute('aria-label', `Сверка исходной модели: ${report.differences.length} изменений, ${report.added.length} деталей, ${conflictCount} конфликтов`)
  sourcePatchReviewSummary.textContent = `${sourceId} · revision ${modelSourceStoredRevision} → ${modelAuthoringSourceId.revision} · ${report.matched.length} привязок · ${report.differences.length} изменённых · ${report.added.length} добавленных · ${conflictCount} конфликтов`
  sourcePatchReviewList.replaceChildren()

  const appendSection = (title: string) => {
    const section = document.createElement('section'); section.className = 'source-patch-review-section'
    const heading = document.createElement('h3'); heading.textContent = title; section.append(heading)
    sourcePatchReviewList.append(section)
    return section
  }
  if (modelSourceRenamedAnchors.length) {
    const section = appendSection('Применённые миграции')
    for (const renamed of modelSourceRenamedAnchors) {
      const row = document.createElement('div'); row.className = 'source-patch-review-row'
      row.textContent = `${renamed.from} → ${renamed.to}`; section.append(row)
    }
  }
  if (report.differences.length) {
    const section = appendSection('Отличия от текущего source')
    for (const difference of report.differences) {
      const part = documentState.objects.find((item) => item.id === difference.partId)
      const row = document.createElement('article'); row.className = 'source-patch-review-row'
      const title = document.createElement('strong'); title.textContent = `${part?.name ?? difference.partId} · ${difference.component}`; row.append(title)
      const detail = document.createElement('div'); detail.className = 'source-patch-review-detail'
      const vectors = difference.transform.map(({ field, source, authored }) => `${field}: [${source.map((n) => n.toFixed(2)).join(', ')}] → [${authored.map((n) => n.toFixed(2)).join(', ')}]`)
      const appearance = difference.appearance.map(({ field, source, authored }) => {
        const from = source.map((value) => typeof value === 'number' ? value.toFixed(2) : value).join(' / ')
        const to = typeof authored === 'number' ? authored.toFixed(2) : authored
        return `${field}: ${from} → ${to}`
      })
      detail.textContent = [...vectors, ...appearance].join(' · ')
      row.append(detail); section.append(row)
    }
  }
  if (report.added.length) {
    const section = appendSection('Авторские детали')
    for (const id of report.added) {
      const part = documentState.objects.find((item) => item.id === id)
      const row = document.createElement('div'); row.className = 'source-patch-review-row'
      row.textContent = `${part?.name ?? id} · не привязана к component anchor`; section.append(row)
    }
  }
  if (conflictCount) {
    const section = appendSection('Требуют решения')
    for (const part of documentState.objects) {
      const anchor = part.runtimeComponent
      if (!anchor || !conflicts.has(anchor)) continue
      const row = document.createElement('article'); row.className = 'source-patch-review-row is-conflict'
      const title = document.createElement('strong'); title.textContent = `${part.name} · ${anchor}`; row.append(title)
      const reason = document.createElement('div'); reason.className = 'source-patch-review-detail'
      reason.textContent = report.missing.includes(anchor) ? 'Якорь отсутствует в текущем source.' : report.ambiguous.includes(anchor) ? 'В source найдено несколько одинаковых якорей.' : 'Несколько authored parts переопределяют один якорь.'
      row.append(reason)
      const actions = document.createElement('div'); actions.className = 'source-patch-review-actions'
      const remap = document.createElement('select'); remap.setAttribute('aria-label', `Новый component anchor для ${part.name}`)
      const empty = document.createElement('option'); empty.value = ''; empty.textContent = 'Выбрать свободный компонент…'; remap.append(empty)
      const occupied = new Set(documentState.objects.filter((candidate) => candidate !== part).flatMap((candidate) => candidate.runtimeComponent ? [candidate.runtimeComponent] : []))
      for (const component of modelSourceComponentTemplates.keys()) {
        if (occupied.has(component) || modelAuthoringSourceRoot.children.filter((candidate) => candidate.name === component).length !== 1) continue
        const option = document.createElement('option'); option.value = component; option.textContent = component; remap.append(option)
      }
      actions.append(remap)
      const apply = document.createElement('button'); apply.type = 'button'; apply.textContent = 'Переназначить'; apply.disabled = true
      remap.addEventListener('change', () => { apply.disabled = !remap.value })
      apply.addEventListener('click', () => {
        if (!remap.value) return
        pushUndo(); part.runtimeComponent = remap.value; replaceVisual(part); changed(); selectObject(part.id)
      })
      actions.append(apply)
      const detach = document.createElement('button'); detach.type = 'button'; detach.textContent = 'Отвязать как box-деталь'
      detach.addEventListener('click', () => { pushUndo(); delete part.runtimeComponent; replaceVisual(part); changed(); selectObject(part.id) })
      actions.append(detach)
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'quiet-danger'; remove.textContent = 'Удалить'
      remove.addEventListener('click', () => {
        pushUndo()
        const root = roots.get(part.id); if (root) { scene.remove(root); disposeTree(root); roots.delete(part.id) }
        documentState.objects = documentState.objects.filter((candidate) => candidate !== part)
        selectedId = null; changed(); selectObject(null)
      })
      actions.append(remove); row.append(actions); section.append(row)
    }
  }
  if (!modelSourceRenamedAnchors.length && !report.differences.length && !report.added.length && !conflictCount) {
    const empty = document.createElement('p'); empty.className = 'source-patch-review-empty'; empty.textContent = 'Патч совпадает с текущим source. Дополнительные авторские изменения не найдены.'
    sourcePatchReviewList.append(empty)
  }
}
sourcePatchReviewButton.addEventListener('click', () => {
  renderSourcePatchReview()
  if (!sourcePatchReviewDialog.open) sourcePatchReviewDialog.showModal()
})
for (const button of [document.querySelector<HTMLButtonElement>('#source-patch-review-close')!, document.querySelector<HTMLButtonElement>('#source-patch-review-done')!]) {
  button.addEventListener('click', () => sourcePatchReviewDialog.close())
}
sourcePatchReviewDialog.addEventListener('click', (event) => {
  if (event.target === sourcePatchReviewDialog) sourcePatchReviewDialog.close()
})

function pushUndo() {
  history.push(documentState)
  updateHistoryButtons()
}
function updateHistoryButtons() {
  ;(document.querySelector<HTMLButtonElement>('#undo')!).disabled = !history.canUndo
  ;(document.querySelector<HTMLButtonElement>('#redo')!).disabled = !history.canRedo
  document.querySelectorAll<HTMLButtonElement>('[data-command="undo"]').forEach((button) => { button.disabled = !history.canUndo })
  document.querySelectorAll<HTMLButtonElement>('[data-command="redo"]').forEach((button) => { button.disabled = !history.canRedo })
}
function updateSpawnMarker() {
  spawnMarker.position.set(documentState.spawn[0], documentState.spawn[1] + 0.08, documentState.spawn[2])
  spawnMarker.rotation.y = (documentState.spawnYaw ?? 0) * Math.PI / 180
}
function renderSpawnFields() {
  spawnFields.replaceChildren()
  const values = document.createElement('div'); values.className = 'triplet'
  documentState.spawn.forEach((value, axis) => {
    const input = document.createElement('input'); input.type = 'number'; input.step = '0.25'; input.value = String(value); input.title = ['X', 'Y', 'Z'][axis]
    input.addEventListener('change', () => {
      const next = Number(input.value)
      if (!Number.isFinite(next)) { input.value = String(documentState.spawn[axis]); return }
      pushUndo(); documentState.spawn[axis] = next; updateSpawnMarker(); changed()
    })
    values.append(input)
  })
  spawnFields.append(values)
  const yaw = document.createElement('input'); yaw.type = 'number'; yaw.min = '-360'; yaw.max = '360'; yaw.step = '1'; yaw.value = String(documentState.spawnYaw ?? 0); yaw.title = 'Направление взгляда игрока в градусах'
  yaw.addEventListener('change', () => {
    const next = Number(yaw.value)
    if (!Number.isFinite(next) || next < -360 || next > 360) { yaw.value = String(documentState.spawnYaw ?? 0); return }
    pushUndo(); documentState.spawnYaw = next; updateSpawnMarker(); changed()
  })
  spawnFields.append(field('Направление °', yaw))
  updateSpawnMarker()
}
const START_STATE_FIELDS: Array<{ key: keyof LevelStartState; label: string; min: number; max: number; step: number }> = [
  { key: 'time', label: 'Время суток · ч', min: 0, max: 24, step: 0.1 },
  { key: 'power', label: 'Запас энергии · 0–1', min: 0, max: 1, step: 0.05 },
  { key: 'radiation', label: 'Радиация игрока · 0–100', min: 0, max: 100, step: 1 },
]
function renderStartStateEditor() {
  startStateEditorElement.replaceChildren()
  for (const descriptor of START_STATE_FIELDS) {
    const input = document.createElement('input'); input.type = 'number'; input.min = String(descriptor.min); input.max = String(descriptor.max); input.step = String(descriptor.step)
    const value = documentState.startState?.[descriptor.key]
    input.value = value === undefined ? '' : String(value); input.placeholder = 'игровое значение'
    input.addEventListener('change', () => {
      const raw = input.value.trim()
      const next = raw === '' ? undefined : Number(raw)
      if (next !== undefined && (!Number.isFinite(next) || next < descriptor.min || next > descriptor.max)) {
        setStatus(`${descriptor.label}: значение от ${descriptor.min} до ${descriptor.max}`, true)
        input.value = value === undefined ? '' : String(value)
        return
      }
      if (next === value) return
      pushUndo()
      const startState = { ...documentState.startState }
      if (next === undefined) delete startState[descriptor.key]
      else startState[descriptor.key] = next
      documentState.startState = Object.keys(startState).length ? startState : undefined
      changed()
    })
    startStateEditorElement.append(field(descriptor.label, input))
  }
  const note = document.createElement('div'); note.className = 'small'; note.textContent = 'Пустые поля сохраняют значения новой игры по умолчанию.'
  startStateEditorElement.append(note)
}
const ENVIRONMENT_FIELDS: Array<{ key: keyof LevelEnvironment; label: string; kind: 'color' | 'number'; fallback?: string; min?: number; max?: number; step?: number }> = [
  { key: 'fogColor', label: 'Цвет тумана', kind: 'color', fallback: '#9a9384' },
  { key: 'fogDensity', label: 'Плотность тумана', kind: 'number', min: 0, max: 0.05, step: 0.001 },
  { key: 'ambientColor', label: 'Цвет ambient', kind: 'color', fallback: '#9fb0c0' },
  { key: 'ambientIntensity', label: 'Сила ambient', kind: 'number', min: 0, max: 10, step: 0.1 },
  { key: 'sunColor', label: 'Цвет солнца', kind: 'color', fallback: '#fff0d1' },
  { key: 'sunIntensity', label: 'Сила солнца', kind: 'number', min: 0, max: 10, step: 0.1 },
  { key: 'hemiColor', label: 'Цвет неба', kind: 'color', fallback: '#e4e8dc' },
  { key: 'groundColor', label: 'Цвет земли', kind: 'color', fallback: '#48524d' },
  { key: 'hemiIntensity', label: 'Сила hemi', kind: 'number', min: 0, max: 10, step: 0.1 },
]
function applyEnvironmentPreview() {
  const environment = documentState.environment ?? {}
  if (environment.fogColor !== undefined || environment.fogDensity !== undefined) {
    previewFog.color.set(environment.fogColor ?? '#9a9384')
    previewFog.density = environment.fogDensity ?? 0.0046
    scene.fog = previewFog
    scene.background = new THREE.Color(environment.fogColor ?? '#9a9384')
  } else {
    scene.fog = defaultEditorFog
    scene.background = defaultEditorBackground.clone()
  }
  ambient.color.set(environment.ambientColor ?? '#9fb0c0')
  ambient.intensity = environment.ambientIntensity ?? 0.3
  sun.color.set(environment.sunColor ?? '#fff0d1')
  sun.intensity = environment.sunIntensity ?? 3.0
  hemi.color.set(environment.hemiColor ?? '#e4e8dc')
  hemi.groundColor.set(environment.groundColor ?? '#48524d')
  hemi.intensity = environment.hemiIntensity ?? 2.0
}
function renderEnvironmentEditor() {
  if (!environmentEditorElement) return
  applyEnvironmentPreview()
  environmentEditorElement.replaceChildren()
  for (const descriptor of ENVIRONMENT_FIELDS) {
    const input = document.createElement('input')
    input.type = descriptor.kind === 'color' ? 'color' : 'number'
    input.placeholder = descriptor.kind === 'number' ? 'по умолчанию' : ''
    input.setAttribute('aria-label', descriptor.label)
    if (descriptor.kind === 'color') { input.style.height = '34px'; input.style.padding = '3px' }
    if (descriptor.kind === 'number') {
      input.min = String(descriptor.min); input.max = String(descriptor.max); input.step = String(descriptor.step)
    }
    const value = documentState.environment?.[descriptor.key]
    input.value = value === undefined ? descriptor.fallback ?? '' : String(value)
    input.addEventListener('change', () => {
      const raw = input.value.trim()
      let next: string | number | undefined
      if (raw) {
        if (descriptor.kind === 'color') {
          if (!/^#[0-9a-fA-F]{6}$/.test(raw)) { setStatus(`${descriptor.label}: используйте формат #RRGGBB`, true); input.value = String(value ?? descriptor.fallback ?? ''); return }
          next = raw
        } else {
          next = Number(raw)
          if (!Number.isFinite(next) || next < descriptor.min! || next > descriptor.max!) { setStatus(`${descriptor.label}: значение от ${descriptor.min} до ${descriptor.max}`, true); input.value = String(value ?? ''); return }
        }
      }
      pushUndo()
      const environment = { ...documentState.environment }
      if (next === undefined) delete environment[descriptor.key]
      else Object.assign(environment, { [descriptor.key]: next })
      documentState.environment = Object.keys(environment).length ? environment : undefined
      changed()
    })
    const label = document.createElement('span'); label.textContent = descriptor.label
    const reset = document.createElement('button'); reset.type = 'button'; reset.textContent = '↺'; reset.title = 'Сбросить переопределение'; reset.setAttribute('aria-label', `Сбросить: ${descriptor.label}`)
    reset.disabled = value === undefined
    reset.addEventListener('click', () => {
      if (value === undefined) return
      pushUndo()
      const environment = { ...documentState.environment }
      delete environment[descriptor.key]
      documentState.environment = Object.keys(environment).length ? environment : undefined
      changed()
    })
    const row = document.createElement('div'); row.className = 'field environment-field'; row.append(label, input, reset)
    environmentEditorElement.append(row)
  }
  const note = document.createElement('div'); note.textContent = 'Пустое числовое поле или сброс ↺ оставляет игровое значение без изменений.'; note.className = 'small'
  environmentEditorElement.append(note)
}
function nextMaterialId() {
  let index = (documentState.materials?.length ?? 0) + 1
  let id = `material_${index}`
  while (documentState.materials?.some((material) => material.id === id)) id = `material_${++index}`
  return id
}
function replaceMaterialInstances(materialId: string) {
  const affected = documentState.objects.filter((object) => object.materialId === materialId)
  for (const object of affected) {
    const previous = roots.get(object.id)
    if (previous) { scene.remove(previous); disposeTree(previous) }
    const root = createVisual(object)
    roots.set(object.id, root); scene.add(root)
  }
  if (selectedId) selectObject(selectedId)
  else renderObjectList()
}
function createMaterialFromSelection() {
  const object = documentState.objects.find((item) => item.id === selectedId)
  if (!object || object.behavior || object.model === 'pointLight' || object.model === 'spotLight') {
    setStatus('Выберите статическую модель, чтобы создать общий материал', true); return
  }
  pushUndo()
  const material: LevelMaterial = {
    id: nextMaterialId(), name: `${object.name} · материал`,
    color: object.color ?? '#b9b6a7', roughness: object.roughness ?? 0.8, metalness: object.metalness ?? 0.1,
  }
  documentState.materials ??= []
  documentState.materials.push(material)
  object.materialId = material.id
  delete object.color; delete object.roughness; delete object.metalness
  selectedMaterialId = material.id
  changed(); replaceVisual(object); renderInspector(); renderMaterialEditor()
}
function renderMaterialEditor() {
  if (!materialEditorElement) return
  materialEditorElement.replaceChildren()
  const materials = documentState.materials ?? []
  const count = document.querySelector<HTMLElement>('#material-count')
  if (count) count.textContent = String(materials.length)
  const toolbar = document.createElement('div'); toolbar.className = 'material-toolbar'
  const picker = document.createElement('select'); picker.setAttribute('aria-label', 'Общий материал')
  const empty = document.createElement('option'); empty.value = ''; empty.textContent = materials.length ? 'Выберите материал…' : 'Нет общих материалов'; picker.append(empty)
  for (const material of materials) { const option = document.createElement('option'); option.value = material.id; option.textContent = material.name; picker.append(option) }
  if (!selectedMaterialId || !materials.some((material) => material.id === selectedMaterialId)) selectedMaterialId = materials[0]?.id ?? null
  picker.value = selectedMaterialId ?? ''
  picker.addEventListener('change', () => { selectedMaterialId = picker.value || null; renderMaterialEditor() })
  toolbar.append(picker)
  const add = document.createElement('button'); add.type = 'button'; add.textContent = '+ Новый'
  add.addEventListener('click', () => {
    pushUndo()
    const material: LevelMaterial = { id: nextMaterialId(), name: 'Новый материал', color: '#8d948c', roughness: 0.8, metalness: 0.1 }
    documentState.materials ??= []; documentState.materials.push(material); selectedMaterialId = material.id
    changed(); renderMaterialEditor()
  })
  toolbar.append(add)
  const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Удалить'; remove.disabled = !selectedMaterialId
  remove.addEventListener('click', () => {
    if (!selectedMaterialId) return
    const id = selectedMaterialId
    pushUndo()
    for (const object of documentState.objects) if (object.materialId === id) delete object.materialId
    documentState.materials = materials.filter((material) => material.id !== id)
    if (!documentState.materials.length) delete documentState.materials
    selectedMaterialId = documentState.materials?.[0]?.id ?? null
    rebuildSceneObjects(); changed(); renderMaterialEditor()
  })
  toolbar.append(remove); materialEditorElement.append(toolbar)
  const material = materials.find((item) => item.id === selectedMaterialId)
  const selectedObject = documentState.objects.find((object) => object.id === selectedId)
  const assign = document.createElement('button'); assign.type = 'button'; assign.className = 'material-assign'; assign.textContent = selectedObject?.materialId === material?.id ? '✓ Назначен выбранному объекту' : 'Назначить выбранному объекту'
  assign.disabled = !material || !selectedObject || !!selectedObject.behavior || selectedObject.model === 'pointLight' || selectedObject.model === 'spotLight'
  assign.addEventListener('click', () => {
    if (!material || !selectedObject) return
    pushUndo(); selectedObject.materialId = material.id
    delete selectedObject.color; delete selectedObject.roughness; delete selectedObject.metalness
    changed(); replaceVisual(selectedObject); renderInspector(); renderMaterialEditor()
  })
  materialEditorElement.append(assign)
  if (!material) {
    const note = document.createElement('p'); note.className = 'small material-note'; note.textContent = 'Создайте общий материал и назначьте его нескольким моделям. Изменение цвета и параметров обновит все связанные экземпляры.'
    materialEditorElement.append(note); return
  }
  const references = documentState.objects.filter((object) => object.materialId === material.id).length
  const name = document.createElement('input'); name.value = material.name; name.maxLength = 100
  name.addEventListener('change', () => { const next = name.value.trim(); if (!next || next === material.name) { name.value = material.name; return }; pushUndo(); material.name = next; changed(); renderInspector(); renderMaterialEditor() })
  materialEditorElement.append(field('Имя материала', name))
  const color = document.createElement('input'); color.type = 'color'; color.value = material.color
  let colorUndoCaptured = false
  color.addEventListener('input', () => {
    if (!colorUndoCaptured) { pushUndo(); colorUndoCaptured = true }
    material.color = color.value; replaceMaterialInstances(material.id); setStatus(`Материал обновлён · ${material.name}`)
  })
  color.addEventListener('change', () => { colorUndoCaptured = false; changed(); renderInspector() })
  materialEditorElement.append(field('Базовый цвет', color, 'material-color-field'))
  for (const [key, label] of [['roughness', 'Шероховатость'], ['metalness', 'Металличность']] as const) {
    const input = document.createElement('input'); input.type = 'range'; input.min = '0'; input.max = '1'; input.step = '0.01'; input.value = String(material[key])
    const output = document.createElement('output'); output.textContent = Number(material[key]).toFixed(2)
    let rangeUndoCaptured = false
    input.addEventListener('input', () => {
      if (!rangeUndoCaptured) { pushUndo(); rangeUndoCaptured = true }
      const next = Number(input.value); material[key] = next; output.textContent = next.toFixed(2); replaceMaterialInstances(material.id)
    })
    input.addEventListener('change', () => { rangeUndoCaptured = false; material[key] = Number(input.value); changed(); renderInspector() })
    const row = document.createElement('div'); row.className = 'material-range-row'; const caption = document.createElement('span'); caption.textContent = label; row.append(caption, input, output); materialEditorElement.append(row)
  }
  const note = document.createElement('p'); note.className = 'small material-note'; note.textContent = `${references} объектов используют этот общий материал. Сохраняется внутри документа уровня.`
  materialEditorElement.append(note)
}
function renderBlueprintGraph() {
  if (!blueprintEditorElement) return
  blueprintEditorElement.replaceChildren()
  const object = documentState.objects.find((item) => item.id === selectedId)
  const behavior = object?.behavior
  if (!object || behavior?.kind !== 'trigger') {
    const empty = document.createElement('div'); empty.className = 'blueprint-empty blueprint-empty-action'
    const title = document.createElement('strong'); title.textContent = 'Начните с proximity-триггера'
    const description = document.createElement('span'); description.textContent = object ? `Выбрано «${object.name}». Создайте триггер рядом с ним — он появится в сцене и иерархии с готовым Blueprint-входом.` : 'Создайте триггер, чтобы задать событие, условия и игровые действия в визуальном графе.'
    const create = document.createElement('button'); create.type = 'button'; create.className = 'primary'; create.textContent = '＋ Создать триггер и открыть Blueprint'
    create.addEventListener('click', createProximityTrigger)
    empty.append(title, description, create); blueprintEditorElement.append(empty); return
  }
  const header = document.createElement('div'); header.className = 'blueprint-toolbar'
  const subtitle = document.createElement('span'); subtitle.className = 'blueprint-subtitle'; subtitle.textContent = `${object.name} · запуск при входе игрока в радиус ${behavior.radius ?? 2.5} м`
  header.append(subtitle)
  if (!behavior.graph) {
    const create = document.createElement('button'); create.type = 'button'; create.className = 'primary'; create.textContent = 'Преобразовать триггер в Blueprint-граф'
    create.addEventListener('click', () => { pushUndo(); behavior.graph = createLegacyTriggerGraph(behavior); delete behavior.requiresFlag; changed(); renderInspector() })
    header.append(create); blueprintEditorElement.append(header)
    const explanation = document.createElement('div'); explanation.className = 'blueprint-empty'; explanation.innerHTML = '<strong>Blueprint пока не создан</strong><span>Текущая логика сохраняется. Преобразование создаст редактируемые event, condition и action nodes в документе уровня.</span>'
    blueprintEditorElement.append(explanation); return
  }
  const graph = behavior.graph
  const typeNames: Record<LevelLogicNodeType, string> = {
    'event.proximity': 'Событие · близость игрока', 'condition.flag': 'Условие · локальный флаг',
    'action.message': 'Действие · сообщение', 'action.heal': 'Действие · лечение', 'action.setFlag': 'Действие · установить флаг',
    'action.questStage': 'Действие · этап квеста', 'action.effects': 'Действие · игровые эффекты', 'action.terminal': 'Действие · терминал',
  }
  const palette = document.createElement('select'); palette.setAttribute('aria-label', 'Тип Blueprint-узла')
  const nodeTypes: LevelLogicNodeType[] = ['condition.flag', 'action.message', 'action.heal', 'action.setFlag', 'action.questStage', 'action.effects', 'action.terminal']
  for (const type of nodeTypes) { const option = document.createElement('option'); option.value = type; option.textContent = typeNames[type]; palette.append(option) }
  const add = document.createElement('button'); add.type = 'button'; add.textContent = '+ Добавить узел'; add.disabled = graph.nodes.length >= 32
  add.addEventListener('click', () => {
    pushUndo()
    const quests = questCatalog(), questId = Object.keys(quests)[0]
    const node = createDefaultBlueprintNode(palette.value as LevelLogicNodeType, graph.nodes.length, {
      questId, questStage: questId ? Object.keys(quests[questId]!.stages)[0] : undefined, terminalId: Object.keys(TERMINALS)[0],
    })
    while (graph.nodes.some((item) => item.id === node.id)) node.id = `${node.id}_x`
    graph.nodes.push(node); changed(); renderInspector()
  })
  const connectionState = document.createElement('span'); connectionState.className = 'blueprint-connection-state'
  const updateConnectionLabel = () => { connectionState.textContent = pendingGraphSource ? `Выход выбран: ${nodesForStatus(graph, pendingGraphSource.id)} · выберите вход другого узла` : 'Кликните выход узла, затем вход следующего узла для связи' }
  updateConnectionLabel()
  header.append(palette, add, connectionState); blueprintEditorElement.append(header)
  const edgeList = document.createElement('div'); edgeList.className = 'blueprint-edge-list'
  for (const link of graph.links) {
    const from = graph.nodes.find((node) => node.id === link.from), to = graph.nodes.find((node) => node.id === link.to)
    const row = document.createElement('div'); row.className = 'blueprint-edge-item'
    const label = document.createElement('span'); label.textContent = `${from ? typeNames[from.type] : link.from} · ${link.output ?? 'exec'} → ${to ? typeNames[to.type] : link.to}`
    const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = '×'; remove.title = 'Удалить связь'
    remove.addEventListener('click', () => { pushUndo(); graph.links = graph.links.filter((edge) => edge.id !== link.id); changed(); renderInspector() })
    row.append(label, remove); edgeList.append(row)
  }
  blueprintEditorElement.append(edgeList)
  const scroll = document.createElement('div'); scroll.className = 'blueprint-scroll'
  const board = document.createElement('div'); board.className = 'blueprint-board'
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.classList.add('blueprint-wires'); svg.setAttribute('viewBox', '0 0 1500 900'); svg.setAttribute('width', '1500'); svg.setAttribute('height', '900')
  board.append(svg)
  const nodeElements = new Map<string, HTMLDivElement>()
  const drawWires = () => {
    svg.replaceChildren()
    const boardBounds = board.getBoundingClientRect()
    for (const link of graph.links) {
      const source = nodeElements.get(link.from), target = nodeElements.get(link.to)
      const output = source?.querySelector<HTMLElement>(`[data-output="${link.output ?? 'exec'}"]`)
      const input = target?.querySelector<HTMLElement>('[data-input]')
      if (!source || !target || !output || !input) continue
      const outputBounds = output.getBoundingClientRect(), inputBounds = input.getBoundingClientRect()
      const startX = outputBounds.right - boardBounds.left, startY = outputBounds.top + outputBounds.height / 2 - boardBounds.top
      const endX = inputBounds.left - boardBounds.left, endY = inputBounds.top + inputBounds.height / 2 - boardBounds.top
      const bend = Math.max(48, Math.abs(endX - startX) * 0.45)
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      path.setAttribute('d', `M ${startX} ${startY} C ${startX + bend} ${startY}, ${endX - bend} ${endY}, ${endX} ${endY}`)
      path.setAttribute('class', `blueprint-wire${link.output === 'false' ? ' is-false' : link.output === 'true' ? ' is-true' : ''}`)
      svg.append(path)
    }
  }
  const commitNodeEdit = (mutate: () => void) => { pushUndo(); mutate(); changed(); renderInspector() }
  const connectInput = (targetId: string) => {
    if (!pendingGraphSource) { setStatus('Сначала выберите выход узла', true); return }
    if (graph.nodes.find((node) => node.id === targetId)?.type === 'event.proximity') { setStatus('Событие входа не принимает связи', true); return }
    if (pendingGraphSource.id === targetId) { setStatus('Нельзя соединить узел с самим собой', true); return }
    if (graph.links.some((edge) => edge.from === pendingGraphSource!.id && (edge.output ?? 'exec') === pendingGraphSource!.output)) { setStatus('У этого выхода уже есть связь', true); return }
    pushUndo(); graph.links.push({ id: `link_${graph.links.length + 1}`, from: pendingGraphSource.id, to: targetId, ...(pendingGraphSource.output === 'exec' ? {} : { output: pendingGraphSource.output }) })
    pendingGraphSource = null; changed(); renderInspector()
  }
  const editNode = (node: LevelLogicNode) => {
    const card = document.createElement('article'); card.className = `blueprint-node node-${node.type.split('.')[0]}`; card.style.left = `${node.position[0]}px`; card.style.top = `${node.position[1]}px`
    nodeElements.set(node.id, card)
    const title = document.createElement('header'); title.className = 'blueprint-node-title'
    const name = document.createElement('strong'); name.textContent = typeNames[node.type]
    const id = document.createElement('small'); id.textContent = node.id
    const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = '×'; remove.disabled = node.id === graph.entry; remove.title = 'Удалить узел'
    remove.addEventListener('click', () => { pushUndo(); graph.nodes = graph.nodes.filter((item) => item.id !== node.id); graph.links = graph.links.filter((edge) => edge.from !== node.id && edge.to !== node.id); changed(); renderInspector() })
    title.append(name, id, remove); card.append(title)
    const body = document.createElement('div'); body.className = 'blueprint-node-body'
    const editText = (key: 'text' | 'flag', value: string, label: string) => {
      const input = document.createElement(key === 'text' ? 'textarea' : 'input') as HTMLInputElement | HTMLTextAreaElement
      if (key === 'text') (input as HTMLTextAreaElement).rows = 2
      input.value = value; input.setAttribute('aria-label', label); input.placeholder = label
      input.addEventListener('change', () => commitNodeEdit(() => { node[key] = input.value }))
      body.append(input)
    }
    if (node.type === 'condition.flag') {
      editText('flag', node.flag ?? '', 'Флаг уровня')
      const expected = document.createElement('select'); expected.innerHTML = '<option value="true">установлен</option><option value="false">не установлен</option>'; expected.value = String(node.expected !== false)
      expected.addEventListener('change', () => commitNodeEdit(() => { node.expected = expected.value === 'true' }))
      body.append(expected)
    } else if (node.type === 'action.message') editText('text', node.text ?? '', 'Текст сообщения')
    else if (node.type === 'action.setFlag') editText('flag', node.flag ?? '', 'Флаг уровня')
    else if (node.type === 'action.questStage') {
      const quest = document.createElement('select')
      for (const [questId, definition] of Object.entries(questCatalog())) { const option = document.createElement('option'); option.value = questId; option.textContent = definition.stages ? `${questId} · ${Object.keys(definition.stages).length} этапов` : questId; quest.append(option) }
      quest.value = node.target ?? Object.keys(questCatalog())[0]!
      const stage = document.createElement('select')
      const fillStages = () => { stage.replaceChildren(); for (const stageId of Object.keys(questCatalog()[quest.value]!.stages)) { const option = document.createElement('option'); option.value = stageId; option.textContent = stageId; stage.append(option) } }
      fillStages(); stage.value = node.stage ?? stage.options[0]?.value ?? ''
      quest.addEventListener('change', () => { fillStages(); commitNodeEdit(() => { node.target = quest.value; node.stage = stage.value }) })
      stage.addEventListener('change', () => commitNodeEdit(() => { node.stage = stage.value }))
      body.append(quest, stage)
    } else if (node.type === 'action.effects') {
      const input = document.createElement('textarea'); input.rows = 4; input.spellcheck = false; input.value = JSON.stringify(node.effects ?? [], null, 2); input.setAttribute('aria-label', 'Игровые эффекты JSON')
      input.addEventListener('change', () => {
        let effects: unknown
        try { effects = JSON.parse(input.value) } catch { setStatus('В узле эффектов повреждён JSON', true); input.value = JSON.stringify(node.effects ?? [], null, 2); return }
        const previous = node.effects
        pushUndo(); node.effects = effects as LevelLogicNode['effects']
        if (!isLevelDocument(documentState)) { node.effects = previous; history.discardLast(); updateHistoryButtons(); setStatus('Эффекты не прошли проверку схемы', true); input.value = JSON.stringify(previous ?? [], null, 2); return }
        changed(); renderInspector()
      })
      body.append(input)
    } else if (node.type === 'action.terminal') {
      const terminal = document.createElement('select')
      for (const terminalId of Object.keys(TERMINALS)) { const option = document.createElement('option'); option.value = terminalId; option.textContent = terminalId; terminal.append(option) }
      terminal.value = node.target ?? Object.keys(TERMINALS)[0]!
      terminal.addEventListener('change', () => commitNodeEdit(() => { node.target = terminal.value }))
      body.append(terminal)
    } else {
      const note = document.createElement('small'); note.textContent = node.type === 'event.proximity' ? `Вход · ${behavior.radius ?? 2.5} м` : 'Без дополнительных параметров'; body.append(note)
    }
    card.append(body)
    const ports = document.createElement('footer'); ports.className = 'blueprint-node-ports'
    const inputPort = document.createElement('button'); inputPort.type = 'button'; inputPort.textContent = 'Вход'; inputPort.dataset.input = 'true'; inputPort.disabled = node.type === 'event.proximity'; inputPort.addEventListener('click', () => connectInput(node.id)); ports.append(inputPort)
    if (node.type === 'condition.flag') {
      for (const [output, label] of [['true', 'Да'], ['false', 'Нет']] as const) { const button = document.createElement('button'); button.type = 'button'; button.textContent = label; button.dataset.output = output; button.classList.toggle('is-pending', pendingGraphSource?.id === node.id && pendingGraphSource.output === output); button.addEventListener('click', () => { pendingGraphSource = { id: node.id, output }; updateConnectionLabel(); blueprintEditorElement.querySelectorAll('.blueprint-node-ports [data-output]').forEach((port) => port.classList.toggle('is-pending', port === button)) }); ports.append(button) }
    } else {
      const outputPort = document.createElement('button'); outputPort.type = 'button'; outputPort.textContent = 'Выход'; outputPort.dataset.output = 'exec'; outputPort.classList.toggle('is-pending', pendingGraphSource?.id === node.id && pendingGraphSource.output === 'exec'); outputPort.addEventListener('click', () => { pendingGraphSource = { id: node.id, output: 'exec' }; updateConnectionLabel(); blueprintEditorElement.querySelectorAll('.blueprint-node-ports [data-output]').forEach((port) => port.classList.toggle('is-pending', port === outputPort)) }); ports.append(outputPort)
    }
    card.append(ports)
    title.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || (event.target as HTMLElement).closest('button')) return
      const startX = event.clientX, startY = event.clientY, originX = node.position[0], originY = node.position[1]
      pushUndo()
      title.setPointerCapture(event.pointerId)
      const move = (next: PointerEvent) => {
        if (next.pointerId !== event.pointerId) return
        const bounds = board.getBoundingClientRect()
        node.position[0] = Math.max(0, Math.min(1250, originX + next.clientX - startX + scroll.scrollLeft - bounds.left))
        node.position[1] = Math.max(0, Math.min(740, originY + next.clientY - startY + scroll.scrollTop - bounds.top))
        card.style.left = `${node.position[0]}px`; card.style.top = `${node.position[1]}px`; drawWires()
      }
      const finish = (up: PointerEvent) => {
        if (up.pointerId !== event.pointerId) return
        title.removeEventListener('pointermove', move); title.removeEventListener('pointerup', finish); title.removeEventListener('pointercancel', finish)
        if (title.hasPointerCapture(event.pointerId)) title.releasePointerCapture(event.pointerId)
        changed(); renderInspector()
      }
      title.addEventListener('pointermove', move); title.addEventListener('pointerup', finish); title.addEventListener('pointercancel', finish); event.preventDefault()
    })
    board.append(card)
  }
  for (const node of graph.nodes) editNode(node)
  drawWires(); scroll.append(board); blueprintEditorElement.append(scroll)
  function nodesForStatus(current: LevelLogicGraph, id: string) { return current.nodes.find((node) => node.id === id)?.type ?? id }
}
window.addEventListener('archon-editor-mode', (event) => {
  renderBlueprintGraph()
  const mode = (event as CustomEvent<string>).detail
  if (mode === 'model-preview') { if (!modelPreviewActive) void openModelPreview(selectedAsset) }
  else if (modelPreviewActive) closeModelPreview()
  if (modelAuthoringActive && mode !== 'model-edit' && !closeModelAuthoring()) window.dispatchEvent(new CustomEvent('archon-model-authoring'))
})
function renderAudioEditor() {
  audioEditorElement.replaceChildren()
  const audio = documentState.audio ?? {}
  const enabled = document.createElement('input'); enabled.type = 'checkbox'; enabled.checked = audio.musicEnabled !== false
  enabled.addEventListener('change', () => {
    pushUndo(); documentState.audio = { ...documentState.audio, musicEnabled: enabled.checked }; changed()
  })
  const musicToggle = document.createElement('label'); musicToggle.className = 'audio-toggle'; musicToggle.append(enabled, document.createTextNode(' Динамическая музыка уровня'))
  audioEditorElement.append(musicToggle)
  const addSlider = (key: 'musicVolume' | 'ambienceVolume', label: string) => {
    const value = audio[key] ?? 1
    const input = document.createElement('input'); input.type = 'range'; input.min = '0'; input.max = '1'; input.step = '0.01'; input.value = String(value); input.setAttribute('aria-label', label)
    const output = document.createElement('output'); output.textContent = `${Math.round(value * 100)}%`
    input.addEventListener('input', () => { output.textContent = `${Math.round(Number(input.value) * 100)}%` })
    input.addEventListener('change', () => {
      const next = Number(input.value)
      if (!Number.isFinite(next) || next < 0 || next > 1 || next === value) return
      pushUndo(); documentState.audio = { ...documentState.audio, [key]: next }; changed()
    })
    const row = document.createElement('label'); row.className = 'audio-slider-row'
    const caption = document.createElement('span'); caption.textContent = label
    row.append(caption, input, output); audioEditorElement.append(row)
  }
  addSlider('musicVolume', 'Музыка')
  addSlider('ambienceVolume', 'Атмосфера')
  const note = document.createElement('p'); note.className = 'small audio-note'; note.textContent = 'Редактор остаётся беззвучным. Настройки звучат только в тесте уровня; общий звук игрока учитывается отдельно.'
  audioEditorElement.append(note)
}
function uniqueId() {
  let id: string
  do { id = `model-${idCounter++}` } while (documentState.objects.some((object) => object.id === id))
  return id
}
function primitiveColor(model: EditorModel) {
  return model === 'cylinder' ? '#c77938' : model === 'sphere' ? '#78906a' : '#8d948c'
}
function makeObject(model: EditorModel): LevelObject {
  const index = documentState.objects.length + 1
  const size: Vec3Tuple = model === 'box' ? [2, 1, 0.25] : model === 'cylinder' ? [0.65, 1.3, 0.65] : model === 'barrel' ? [0.8, 1.8, 0.8] : [1, 1, 1]
  return {
    id: uniqueId(), name: `${MODEL_LABELS[model] ?? model} ${index}`, model,
    position: [0, 0.7, 0], rotation: [0, 0, 0], scale: size,
    ...(PRIMITIVE_MODELS.includes(model as typeof PRIMITIVE_MODELS[number]) ? { color: primitiveColor(model) } : {}),
    ...(model === 'barrel' || model === 'crate' ? { variant: 'rust' as const } : {}),
    ...(model === 'pointLight' ? { color: '#ffd49a', lightIntensity: 2, lightDistance: 12 } : model === 'spotLight' ? { color: '#ffd49a', lightIntensity: 2, lightDistance: 12, lightAngle: 35, lightPenumbra: 0.3 } : {}),
  }
}
function isObjectVisibleInEditor(object: LevelObject) {
  return object.editorHidden !== true && (isolatedObjectId === null || isolatedObjectId === object.id)
}
function applyEditorVisibility() {
  for (const object of documentState.objects) {
    const root = roots.get(object.id)
    if (root) root.visible = isObjectVisibleInEditor(object)
  }
  selectObject(selectedId)
}
function toggleIsolation() {
  const object = documentState.objects.find((item) => item.id === selectedId)
  if (!object) return
  if (isolatedObjectId === object.id) isolatedObjectId = null
  else if (object.editorHidden) { setStatus('Сначала покажите объект в иерархии', true); return }
  else isolatedObjectId = object.id
  applyEditorVisibility()
  renderObjectList()
}
function createRuntimeComponentVisual(object: LevelObject) {
  const source = object.runtimeComponent ? modelSourceComponentTemplates.get(object.runtimeComponent) : undefined
  if (!source) {
    const root = new THREE.Group()
    root.name = object.name; root.userData.levelObjectId = object.id; root.userData.levelEditorPatchConflict = true
    const geometry = new THREE.BoxGeometry(1, 1, 1); geometry.userData.ownedAssemblyGeometry = true
    const material = new THREE.MeshBasicMaterial({ name: `level-editor:${object.id}:unresolved-source`, color: '#f06b5e', wireframe: true, transparent: true, opacity: 0.82 })
    const placeholder = new THREE.Mesh(geometry, material); placeholder.name = 'unresolved-source-anchor'
    placeholder.userData.levelEditorPatchConflict = true
    root.add(placeholder)
    root.position.set(...object.position); root.rotation.set(...object.rotation); root.scale.set(...object.scale)
    return root
  }
  const component = source.clone(true)
  component.userData.levelEditorSourceClone = true
  const root = new THREE.Group()
  root.name = object.name; root.userData.levelObjectId = object.id; root.add(component)
  root.position.set(...object.position); root.rotation.set(...object.rotation); root.scale.set(...object.scale)
  const linked = object.materialId ? documentState.materials?.find((material) => material.id === object.materialId) : undefined
  if (linked || object.color || object.roughness !== undefined || object.metalness !== undefined) component.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return
    const paint = (sourceMaterial: THREE.Material) => {
      const material = sourceMaterial.clone() as THREE.Material & { color?: THREE.Color; roughness?: number; metalness?: number }
      material.name = `level-editor:${object.id}:${sourceMaterial.name || 'material'}`
      if (linked && material.color) material.color.set(linked.color)
      else if (object.color && material.color) material.color.set(object.color)
      if (linked) { material.roughness = linked.roughness; material.metalness = linked.metalness }
      else {
        if (object.roughness !== undefined && typeof material.roughness === 'number') material.roughness = object.roughness
        if (object.metalness !== undefined && typeof material.metalness === 'number') material.metalness = object.metalness
      }
      return material
    }
    node.material = Array.isArray(node.material) ? node.material.map(paint) : paint(node.material)
  })
  return root
}
function createVisual(object: LevelObject) {
  if (object.runtimeComponent) return createRuntimeComponentVisual(object)
  let preview = object
  if (object.behavior) {
    const behavior = object.behavior
    const factor = behavior.scale ?? 1
    const model: EditorModel = behavior.kind === 'enemy' || behavior.kind === 'trigger' || behavior.kind === 'pickup' ? 'sphere' : behavior.kind === 'npc' || behavior.kind === 'prop' && behavior.id === 'barrel' ? 'cylinder' : 'box'
    const size: Vec3Tuple = behavior.kind === 'enemy' ? [0.7 * factor, factor, 0.7 * factor]
      : behavior.kind === 'trigger' ? [0.45, 0.45, 0.45]
        : behavior.kind === 'pickup' ? [0.3, 0.3, 0.3]
          : behavior.kind === 'npc' ? [0.6 * factor, 1.4 * factor, 0.6 * factor]
            : behavior.kind === 'prop' && behavior.id === 'barrel' ? [0.6 * factor, 1.8 * factor, 0.6 * factor]
              : behavior.kind === 'prop' ? [factor, factor, factor]
          : behavior.kind === 'door' ? [behavior.width ?? 1.2, behavior.height ?? 2.2, 0.12]
            : behavior.kind === 'terminal' ? [0.8 * factor, 1.5 * factor, 0.6 * factor]
              : behavior.kind === 'device' ? [0.9 * factor, 1.2 * factor, 0.7 * factor]
                : behavior.kind === 'lift' ? [behavior.size ?? 2.4, 0.3, behavior.size ?? 2.4]
                  : [0.8 * factor, 1.1 * factor, 0.6 * factor]
    const color = behavior.kind === 'enemy' ? '#d55b3f' : behavior.kind === 'trigger' ? '#f1d35d' : behavior.kind === 'pickup' ? '#e5bf52' : behavior.kind === 'prop' ? behavior.variant === 'fuel' ? '#d4772b' : behavior.variant === 'rad' ? '#a5a122' : behavior.variant === 'mil' ? '#64804b' : '#8b684b' : behavior.kind === 'npc' ? behavior.npcProfile?.color ?? '#70a779' : behavior.kind === 'door' ? '#8293a0' : behavior.kind === 'terminal' ? '#55a9ad' : behavior.kind === 'device' ? '#c6a04a' : behavior.kind === 'lift' ? '#747e84' : '#b47a45'
    preview = { ...object, model, scale: size, color }
  }
  const sharedMaterial = object.materialId ? documentState.materials?.find((material) => material.id === object.materialId) : undefined
  if (sharedMaterial) preview = { ...preview, color: sharedMaterial.color, roughness: sharedMaterial.roughness, metalness: sharedMaterial.metalness }
  const extensions = object.wall ? wallEndpointExtensions(object, documentState.objects) : { start: 0, end: 0 }
  const joinProfiles = object.wall ? wallEndpointProfiles(object, documentState.objects) : {}
  if (object.wall) wallVisualExtensions.set(object.id, { ...extensions, joinProfiles })
  else wallVisualExtensions.delete(object.id)
  const root = createLevelObjectVisual(preview, true, extensions, joinProfiles)
  if (object.behavior) {
    const previewMesh = root.getObjectByName(`${object.id}:model`)
    if (previewMesh) previewMesh.position.y += 0.5
  }
  if (object.assembly) root.traverse((node) => { if (node.userData.levelObjectId) node.userData.levelObjectId = object.id })
  if (object.behavior?.kind === 'trigger') {
    const geometry = new THREE.SphereGeometry(object.behavior.radius ?? 2.5, 20, 14); geometry.userData.ownedAssemblyGeometry = true
    const material = new THREE.MeshBasicMaterial({ name: `level-editor:${object.id}:trigger-radius`, color: '#f1d35d', wireframe: true, transparent: true, opacity: 0.16, depthWrite: false })
    const radius = new THREE.Mesh(geometry, material); radius.name = `${object.id}:trigger-radius`; radius.userData.levelObjectId = object.id; radius.raycast = () => {}
    radius.scale.set(1 / object.scale[0], 1 / object.scale[1], 1 / object.scale[2])
    root.add(radius)
  }
  if (!object.behavior && (object.model === 'pointLight' || object.model === 'spotLight')) {
    const geometry = new THREE.SphereGeometry(0.16, 16, 12); geometry.userData.ownedAssemblyGeometry = true
    const material = new THREE.MeshBasicMaterial({ name: `level-editor:${object.id}:light-marker`, color: object.color ?? '#ffd49a' })
    const marker = new THREE.Mesh(geometry, material); marker.name = `${object.id}:light-marker`; marker.userData.levelObjectId = object.id
    root.add(marker)
    const distance = object.lightDistance ?? 12
    if (distance > 0) {
      const isSpot = object.model === 'spotLight'
      const radius = isSpot ? Math.tan(THREE.MathUtils.degToRad(object.lightAngle ?? 35)) * distance : distance
      const rangeGeometry = isSpot ? new THREE.ConeGeometry(radius, distance, 24, 1, true) : new THREE.SphereGeometry(distance, 20, 12)
      rangeGeometry.userData.ownedAssemblyGeometry = true
      if (isSpot) { rangeGeometry.rotateX(Math.PI / 2); rangeGeometry.translate(0, 0, -distance / 2) }
      const rangeMaterial = new THREE.MeshBasicMaterial({ name: `level-editor:${object.id}:light-range`, color: object.color ?? '#ffd49a', wireframe: true, transparent: true, opacity: 0.18, depthWrite: false })
      const range = new THREE.Mesh(rangeGeometry, rangeMaterial); range.name = `${object.id}:light-range`; range.userData.levelObjectId = object.id; range.visible = selectedId === object.id; range.raycast = () => {}
      root.add(range)
    }
  }
  if (object.behavior) {
    root.children[0]?.scale.set(...preview.scale)
    root.scale.set(...object.scale)
  }
  root.visible = isObjectVisibleInEditor(object)
  return root
}
function clearModelPreviewRoot() {
  if (!modelPreviewRoot) return
  scene.remove(modelPreviewRoot)
  modelPreviewRoot = null
}
async function openModelPreview(asset: AssetBrowserItem) {
  if (wallToolActive) setWallToolActive(false)
  if (modelAuthoringActive) { setStatus('Сначала завершите редактирование составной модели', true); return }
  if (isAssemblyAsset(asset)) { const model = modelAssemblyCache.get(asset.slice('assembly:'.length))!; startModelAuthoring(model.name, model); return }
  selectedAsset = asset
  const editRuntimeModel = document.querySelector<HTMLButtonElement>('#edit-runtime-model')!
  editRuntimeModel.hidden = asset !== 'vehicle:buggy' && asset !== 'vehicle:boat'
  editRuntimeModel.textContent = asset === 'vehicle:boat' ? 'Редактировать детали лодки' : 'Редактировать детали багги'
  addModelButton.disabled = true
  syncAddSelectedAssetButton()
  if (!modelPreviewActive) {
    modelPreviewActive = true
    const visibility = new Map<THREE.Object3D, boolean>()
    for (const object of [grid, axes, ground, spawnMarker, boxHelper, ...roots.values()]) { visibility.set(object, object.visible); object.visible = false }
    transform.detach()
    modelPreviewSnapshot = { background: scene.background, fog: scene.fog, visibility, cameraPosition: camera.position.clone(), cameraNear: camera.near, cameraFar: camera.far, orbitTarget: orbit.target.clone() }
    scene.background = defaultEditorBackground.clone(); scene.fog = null
    document.body.dataset.modelPreview = 'true'
    document.querySelector<HTMLElement>('#model-preview-overlay')!.hidden = false
    closeModelPreviewButton.hidden = false
    window.dispatchEvent(new CustomEvent('archon-model-preview'))
  }
  const request = ++modelPreviewRequest
  clearModelPreviewRoot()
  const label = assetLabel(asset)
  document.querySelector<HTMLElement>('#model-preview-name')!.textContent = `Предпросмотр · ${label}`
  try {
    let preview = modelPreviewCache.get(asset)
    if (!preview) {
      if (isEditorModelAsset(asset)) {
        const object = makeObject(asset)
        object.name = label
        object.position = [0, 0, 0]
        object.rotation = [0, 0, 0]
        const root = object.model === 'pointLight' || object.model === 'spotLight' ? createVisual(object) : createLevelObjectVisual(object)
        applyTransform(root, object)
        preview = { root, release: () => disposeTree(root) }
      } else {
        preview = await loadRuntimeModelPreview(asset)
      }
      if (!modelPreviewActive || request !== modelPreviewRequest) { preview.release?.(); return }
      modelPreviewCache.set(asset, preview)
    }
    const root = preview.root
    root.visible = true
    scene.add(root)
    modelPreviewRoot = root
    focusBounds(new THREE.Box3().setFromObject(root))
  } catch (error) {
    document.querySelector<HTMLElement>('#model-preview-name')!.textContent = `Не удалось загрузить модель · ${label}`
    console.error('Model preview failed', error)
  }
}
function closeModelPreview() {
  if (!modelPreviewActive) return
  modelPreviewRequest++
  clearModelPreviewRoot()
  modelPreviewActive = false
  delete document.body.dataset.modelPreview
  document.querySelector<HTMLElement>('#model-preview-overlay')!.hidden = true
  closeModelPreviewButton.hidden = true
  document.querySelector<HTMLButtonElement>('#edit-runtime-model')!.hidden = true
  addModelButton.disabled = !canPlaceAsset(selectedAsset)
  syncAddSelectedAssetButton()
  if (modelPreviewSnapshot) {
    for (const [object, visible] of modelPreviewSnapshot.visibility) if (!rootsHasObject(object)) object.visible = visible
    scene.background = modelPreviewSnapshot.background
    scene.fog = modelPreviewSnapshot.fog
    camera.position.copy(modelPreviewSnapshot.cameraPosition)
    camera.near = modelPreviewSnapshot.cameraNear
    camera.far = modelPreviewSnapshot.cameraFar
    camera.updateProjectionMatrix()
    orbit.target.copy(modelPreviewSnapshot.orbitTarget)
    orbit.update()
  }
  modelPreviewSnapshot = null
  applyEditorVisibility()
}
window.addEventListener('beforeunload', (event) => {
  if (!recoveryReady || (!recoveryPending && !recoveryWriteFailed)) return
  try {
    editorRecoveryStore.saveEmergency(createRecoverySnapshot())
    recoveryPending = false; recoveryWriteFailed = false
    setRecoveryIndicator('saved', 'Черновик сохранён перед перезагрузкой')
  } catch (error) {
    setRecoveryIndicator('error', `Не удалось сохранить черновик: ${error instanceof Error ? error.message : 'ошибка'}`)
    event.preventDefault()
    event.returnValue = ''
  }
})
window.addEventListener('pagehide', () => {
  if (recoveryPending || recoveryWriteFailed) {
    try { editorRecoveryStore.saveEmergency(createRecoverySnapshot()) }
    catch (error) { setRecoveryIndicator('error', `Не удалось сохранить аварийный черновик: ${error instanceof Error ? error.message : 'ошибка'}`) }
  }
  for (const preview of modelPreviewCache.values()) preview.release?.()
  modelPreviewCache.clear()
})
async function startModelAuthoring(name: string, model?: ModelDocument) {
  if (wallToolActive) setWallToolActive(false)
  if (modelAuthoringActive && !closeModelAuthoring()) return
  let sourcePreview: Awaited<ReturnType<typeof loadRuntimeModelPreview>> | undefined
  let sourceParts = model?.parts
  let sourceNeedsSave = false
  let sourceStoredRevision = 0
  let renamedAnchors: Array<{ from: string; to: string }> = []
  if (model?.source) {
    try {
      sourcePreview = await loadRuntimeModelPreview(model.source.id)
      const migrated = migrateProceduralModelPatch(model.source.id, model.source.revision, model.parts)
      sourceParts = migrated.parts
      sourceStoredRevision = migrated.fromRevision
      renamedAnchors = migrated.renamedAnchors
      sourceNeedsSave = migrated.fromRevision !== migrated.revision || renamedAnchors.length > 0
    } catch (error) {
      sourcePreview?.release?.()
      setStatus(error instanceof Error ? error.message : 'Не удалось загрузить или обновить исходную модель', true)
      return
    }
  }
  if (modelPreviewActive) closeModelPreview()
  const visibility = new Map<THREE.Object3D, boolean>()
  const levelRoots = new Map(roots)
  const stagedObjects = [grid, axes, ground, spawnMarker, boxHelper, ...levelRoots.values()]
  for (const object of stagedObjects) { visibility.set(object, object.visible); object.visible = false }
  transform.detach()
  for (const root of levelRoots.values()) scene.remove(root)
  roots.clear()
  modelAuthoringSnapshot = {
    document: documentState, roots: levelRoots, selectedId, selectedQuestId, selectedMaterialId, isolatedObjectId, activeTool, dirty,
    history: history.snapshot(), levelName: levelName.value, saveText: saveState.textContent ?? '', saveColor: saveState.style.color,
    background: scene.background, fog: scene.fog, visibility, cameraPosition: camera.position.clone(), cameraNear: camera.near,
    cameraFar: camera.far, orbitTarget: orbit.target.clone(),
  }
  modelAuthoringActive = true
  modelAuthoringName = model?.name ?? name
  modelAuthoringOriginalName = model?.name ?? name
  modelAuthoringSourceId = model?.source ? { id: model.source.id, revision: currentProceduralModelRevision(model.source.id) } : undefined
  modelAuthoringSourceRoot = sourcePreview?.root
  modelSourceStoredRevision = sourceStoredRevision
  modelSourceRenamedAnchors = renamedAnchors
  modelAuthoringSourceRelease = sourcePreview?.release
  modelSourceComponentTemplates.clear()
  for (const component of sourcePreview?.root.children ?? []) {
    const matches = sourcePreview?.root.children.filter((candidate) => candidate.name === component.name).length ?? 0
    if (modelAuthoringSourceId && matches === 1 && isRuntimeModelComponent(modelAuthoringSourceId.id, component.name)) modelSourceComponentTemplates.set(component.name, component)
  }
  documentState = {
    version: 1, name: modelAuthoringName, spawn: [0, 0, 0],
    objects: sourceParts ? sourceParts.map((part) => ({ ...part, position: [...part.position], rotation: [...part.rotation], scale: [...part.scale] })) : [],
    ...(model?.materials ? { materials: model.materials.map((material) => ({ ...material })) } : {}),
  }
  selectedId = null; selectedMaterialId = null; selectedQuestId = null; isolatedObjectId = null; dirty = sourceNeedsSave
  history.clear()
  scene.background = defaultEditorBackground.clone(); scene.fog = null
  levelName.value = modelAuthoringName; levelSelect.disabled = true; levelName.disabled = true
  document.querySelector<HTMLButtonElement>('#save')!.textContent = 'Сохранить модель'
  document.querySelector<HTMLButtonElement>('#playtest')!.disabled = true
  selectedAsset = 'box'; modelPicker.value = 'box'; assetSearch.value = ''; assetCategory.value = 'all'; addModelButton.textContent = '＋ Деталь'; addModelButton.disabled = false; syncAddSelectedAssetButton(); renderAssetBrowser()
  document.querySelector<HTMLInputElement>('#model-assembly-name')!.value = modelAuthoringName
  document.querySelector<HTMLElement>('#model-library-controls')!.hidden = true
  document.querySelector<HTMLElement>('#model-authoring-controls')!.hidden = false
  document.querySelector<HTMLButtonElement>('#preview-model')!.disabled = true
  document.querySelector<HTMLElement>('#model-preview-name')!.textContent = `Редактор модели · ${modelAuthoringName}`
  document.querySelector<HTMLButtonElement>('#model-preview-return')!.textContent = 'Вернуться к уровню'
  document.querySelector<HTMLElement>('#model-preview-overlay')!.hidden = false
  closeModelPreviewButton.hidden = true
  document.body.dataset.modelPreview = 'true'
  window.dispatchEvent(new CustomEvent('archon-model-authoring'))
  rebuildSceneObjects()
  updateHistoryButtons(); renderQuestEditor(); renderEnvironmentEditor(); renderStartStateEditor(); renderAudioEditor(); renderMaterialEditor(); renderSourcePatchReview()
  if (documentState.objects.length) frameLevel()
  setStatus(model ? `Редактирование модели · ${modelAuthoringName}${sourceNeedsSave ? ' · схема source обновлена, сохраните для миграции' : ''}` : 'Новая составная модель · добавьте детали из браузера')
  scheduleEditorRecoverySave()
}
function closeModelAuthoring(discardChanges = false) {
  if (!modelAuthoringActive || !modelAuthoringSnapshot) return true
  if (dirty && !discardChanges && !window.confirm('У модели есть несохранённые изменения. Закрыть без сохранения?')) return false
  transform.detach()
  for (const root of roots.values()) { scene.remove(root); disposeTree(root) }
  roots.clear()
  modelAuthoringSourceRelease?.(); modelAuthoringSourceRelease = undefined; modelSourceComponentTemplates.clear(); modelAuthoringSourceId = undefined; modelAuthoringSourceRoot = undefined; modelSourceStoredRevision = 0; modelSourceRenamedAnchors = []
  const previous = modelAuthoringSnapshot
  documentState = previous.document
  selectedId = previous.selectedId; selectedQuestId = previous.selectedQuestId; selectedMaterialId = previous.selectedMaterialId
  isolatedObjectId = previous.isolatedObjectId; activeTool = previous.activeTool; dirty = previous.dirty
  transform.setMode(activeTool)
  history.restore(previous.history)
  levelName.value = previous.levelName; levelSelect.disabled = false; levelName.disabled = false
  document.querySelector<HTMLButtonElement>('#save')!.textContent = 'Сохранить'
  document.querySelector<HTMLButtonElement>('#playtest')!.disabled = false
  for (const [id, root] of previous.roots) { roots.set(id, root); scene.add(root) }
  for (const [object, visible] of previous.visibility) if (!rootsHasObject(object)) object.visible = visible
  scene.background = previous.background; scene.fog = previous.fog
  camera.position.copy(previous.cameraPosition); camera.near = previous.cameraNear; camera.far = previous.cameraFar; camera.updateProjectionMatrix()
  orbit.target.copy(previous.orbitTarget); orbit.update()
  modelAuthoringActive = false; modelAuthoringSnapshot = null
  delete document.body.dataset.modelPreview
  document.querySelector<HTMLElement>('#model-preview-overlay')!.hidden = true
  document.querySelector<HTMLElement>('#model-library-controls')!.hidden = false
  document.querySelector<HTMLElement>('#model-authoring-controls')!.hidden = true
  document.querySelector<HTMLButtonElement>('#preview-model')!.disabled = false
  addModelButton.textContent = '＋ В сцену'; addModelButton.disabled = !canPlaceAsset(selectedAsset)
  syncAddSelectedAssetButton()
  applyEditorVisibility(); updateHistoryButtons(); renderSpawnFields(); renderQuestEditor(); renderEnvironmentEditor(); renderStartStateEditor(); renderAudioEditor(); renderMaterialEditor()
  setStatus(previous.dirty ? 'Есть несохранённые изменения' : previous.saveText || 'Готово')
  saveState.style.color = previous.saveColor
  document.querySelector<HTMLButtonElement>('#model-preview-return')!.textContent = 'Вернуться к сцене уровня'
  renderAssetBrowser()
  renderSourcePatchReview()
  scheduleEditorRecoverySave()
  return true
}
function rootsHasObject(object: THREE.Object3D) {
  for (const root of roots.values()) if (root === object) return true
  return false
}
function replaceVisual(object: LevelObject) {
  const oldRoot = roots.get(object.id)
  if (oldRoot) { scene.remove(oldRoot); disposeTree(oldRoot) }
  const root = createVisual(object)
  roots.set(object.id, root); scene.add(root); selectObject(object.id)
}
function applyTransform(root: THREE.Object3D, object: LevelObject) {
  root.position.set(...object.position)
  root.rotation.set(...object.rotation)
  root.scale.set(...object.scale)
}
function disposeTree(object: THREE.Object3D) {
  object.traverse((node) => { if (node.userData.levelEditorManaged) (node.userData.levelEditorDispose as (() => void) | undefined)?.() })
  object.traverse((node) => {
    let owner: THREE.Object3D | null = node
    while (owner && !owner.userData.levelEditorSourceClone && !owner.userData.levelEditorManaged) owner = owner.parent
    if (!(node instanceof THREE.Mesh)) return
    if (!owner && node.geometry.userData.ownedAssemblyGeometry) node.geometry.dispose()
    if (Array.isArray(node.material)) node.material.filter((material) => material.name.startsWith('level-editor:')).forEach((material) => material.dispose())
    else if (node.material !== undefined && node.material.name.startsWith('level-editor:')) node.material.dispose()
  })
}
function rebuildSceneObjects() {
  if (isolatedObjectId && !documentState.objects.some((object) => object.id === isolatedObjectId && !object.editorHidden)) isolatedObjectId = null
  transform.detach()
  for (const root of roots.values()) { scene.remove(root); disposeTree(root) }
  roots.clear()
  wallVisualExtensions.clear()
  for (const object of documentState.objects) {
    const root = createVisual(object)
    roots.set(object.id, root)
    scene.add(root)
  }
  selectObject(selectedId && roots.has(selectedId) ? selectedId : null)
  renderObjectList()
  renderInspector()
  renderSpawnFields()
}
function selectObject(id: string | null) {
  selectedId = id
  for (const [objectId, objectRoot] of roots) {
    const range = objectRoot.getObjectByName(`${objectId}:light-range`)
    if (range) range.visible = objectId === id
  }
  const root = id ? roots.get(id) : null
  const object = id ? documentState.objects.find((item) => item.id === id) : undefined
  if (object && activeTool === 'scale' && (object.behavior || object.model === 'pointLight' || object.model === 'spotLight')) {
    activeTool = 'translate'; transform.setMode('translate')
  }
  if (root) {
    const visible = object ? isObjectVisibleInEditor(object) : false
    if (!object?.editorLocked && visible) transform.attach(root)
    else transform.detach()
    boxHelper.visible = visible
    if (visible) boxHelper.setFromObject(root)
  } else {
    transform.detach()
    boxHelper.visible = false
  }
  renderObjectList()
  renderInspector()
  renderBlueprintGraph()
  scheduleEditorRecoverySave()
}
function focusBounds(bounds: THREE.Box3) {
  const target = bounds.isEmpty() ? new THREE.Vector3() : bounds.getCenter(new THREE.Vector3())
  const size = bounds.isEmpty() ? new THREE.Vector3(8, 4, 8) : bounds.getSize(new THREE.Vector3())
  const direction = camera.position.clone().sub(orbit.target)
  if (direction.lengthSq() < 1e-6) direction.set(1, 0.8, 1)
  direction.normalize()
  const distance = Math.max(3, size.length() * 1.35)
  orbit.target.copy(target)
  camera.position.copy(target).addScaledVector(direction, distance)
  camera.near = Math.max(0.05, distance / 1000)
  camera.far = Math.max(500, distance * 20)
  camera.lookAt(target)
  camera.updateProjectionMatrix()
  orbit.update()
}
function focusSelected() {
  const root = selectedId ? roots.get(selectedId) : null
  if (!root || !root.visible) { setStatus('Выберите видимый объект для фокусировки', true); return }
  focusBounds(new THREE.Box3().setFromObject(root))
}
function frameLevel() {
  const bounds = new THREE.Box3()
  for (const root of roots.values()) if (root.visible) bounds.expandByObject(root)
  if (bounds.isEmpty()) { setStatus('Нет видимых объектов для кадрирования', true); return }
  focusBounds(bounds)
}
function objectModelLabel(object: LevelObject) {
  if (object.assembly) return `Сборка: ${object.assembly.name}`
  const behavior = object.behavior
  if (behavior?.kind === 'enemy') return `Враг · ${ENEMIES[behavior.id]?.name ?? behavior.id}`
  if (behavior?.kind === 'npc') return `NPC · ${NPCS[behavior.id]?.name ?? behavior.id}`
  if (behavior?.kind === 'pickup') return `Подбор · ${ITEMS[behavior.id]?.name ?? behavior.id}`
  if (behavior?.kind === 'prop') return `Физический объект · ${behavior.variant ?? behavior.id}`
  if (behavior?.kind === 'trigger') return 'Триггер события'
  if (behavior) return ({ door: 'Дверь', container: 'Контейнер', terminal: 'Терминал', device: 'Устройство', lift: 'Подъёмник' } as const)[behavior.kind]
  return MODEL_LABELS[object.model] ?? object.model
}
function renderObjectList() {
  listElement.replaceChildren()
  document.querySelector('#object-count')!.textContent = String(documentState.objects.length)
  const query = objectSearch.value.trim().toLocaleLowerCase('ru')
  const kind = objectFilter.value
  const filtered = [...documentState.objects].reverse().filter((object) => {
    const isLight = object.model === 'pointLight' || object.model === 'spotLight'
    if (kind === 'gameplay' && !object.behavior) return false
    if (kind === 'models' && (object.behavior || isLight)) return false
    if (kind === 'lights' && !isLight) return false
    const searchText = `${object.name} ${object.id} ${objectModelLabel(object)} ${object.behavior?.kind ?? ''} ${object.behavior?.id ?? ''}`.toLocaleLowerCase('ru')
    return !query || searchText.includes(query)
  })
  const summary = document.querySelector<HTMLElement>('#object-filter-count')
  if (summary) summary.textContent = filtered.length === documentState.objects.length ? `${documentState.objects.length} объектов` : `${filtered.length} из ${documentState.objects.length}`
  for (const object of filtered) {
    const row = document.createElement('div'); row.className = 'object-row'
    const button = document.createElement('button')
    button.className = `object-item${object.id === selectedId ? ' active' : ''}${object.editorHidden ? ' is-hidden' : ''}${object.editorLocked ? ' is-locked' : ''}${object.id === isolatedObjectId ? ' is-isolated' : ''}`
    button.title = `${object.name} · ${object.model}`
    const type = document.createElement('span'); type.className = 'type'; type.textContent = objectModelLabel(object)
    const name = document.createElement('span'); name.className = 'objname'; name.textContent = object.name
    button.append(type, name)
    button.addEventListener('click', () => selectObject(object.id))
    button.addEventListener('contextmenu', (event) => { event.preventDefault(); event.stopPropagation(); selectObject(object.id); showObjectContextMenu(event.clientX, event.clientY) })
    const visibility = document.createElement('button'); visibility.type = 'button'; visibility.className = `object-row-action${object.editorHidden ? ' active' : ''}`
    visibility.textContent = object.editorHidden ? '○' : '◉'; visibility.title = object.editorHidden ? 'Показать в редакторе' : 'Скрыть в редакторе'
    visibility.setAttribute('aria-label', visibility.title); visibility.setAttribute('aria-pressed', String(object.editorHidden === true))
    visibility.addEventListener('click', () => {
      pushUndo()
      if (object.editorHidden) delete object.editorHidden
      else {
        object.editorHidden = true
        if (isolatedObjectId === object.id) isolatedObjectId = null
      }
      applyEditorVisibility()
      changed(); renderObjectList()
    })
    const lock = document.createElement('button'); lock.type = 'button'; lock.className = `object-row-action${object.editorLocked ? ' active' : ''}`
    lock.textContent = object.editorLocked ? '●' : '–'; lock.title = object.editorLocked ? 'Разблокировать трансформ' : 'Заблокировать трансформ'
    lock.setAttribute('aria-label', lock.title); lock.setAttribute('aria-pressed', String(object.editorLocked === true))
    lock.addEventListener('click', () => {
      pushUndo()
      if (object.editorLocked) delete object.editorLocked
      else object.editorLocked = true
      changed(); renderObjectList()
      if (selectedId === object.id) selectObject(object.id)
    })
    row.append(button, visibility, lock); listElement.append(row)
  }
  if (!filtered.length) {
    const empty = document.createElement('div'); empty.className = 'hierarchy-empty'; empty.textContent = documentState.objects.length ? 'Ничего не найдено' : 'Уровень пока пуст.'
    if (documentState.objects.length) {
      const clear = document.createElement('button'); clear.type = 'button'; clear.textContent = 'Сбросить фильтр'
      clear.addEventListener('click', () => { objectSearch.value = ''; objectFilter.value = 'all'; renderObjectList(); objectSearch.focus() })
      empty.append(clear)
    }
    listElement.append(empty)
  }
  updateEditorStatus()
}
objectSearch.addEventListener('input', renderObjectList)
objectFilter.addEventListener('change', renderObjectList)
function field(label: string, content: HTMLElement, id?: string) {
  const row = document.createElement('div')
  row.className = 'field'
  if (id) row.id = id
  const caption = document.createElement('label'); caption.textContent = label
  row.append(caption, content)
  return row
}
function updateQuestReferences(oldId: string, nextId: string | null) {
  const fallbackId = nextId ?? Object.keys(QUESTS)[0]
  const fallbackStage = Object.keys(questCatalog()[fallbackId].stages)[0]
  for (const object of documentState.objects) {
    const behavior = object.behavior
    if (!behavior) continue
    if (behavior.kind === 'trigger' && behavior.id === 'quest_stage' && behavior.target === oldId) {
      if (nextId) behavior.target = nextId
      else { behavior.target = fallbackId; behavior.stage = fallbackStage }
    }
    if (behavior.kind !== 'npc' || !behavior.dialogueGraph) continue
    for (const node of Object.values(behavior.dialogueGraph.nodes)) for (const choice of node.choices) {
      if (choice.requiresQuest?.id === oldId) {
        if (nextId) choice.requiresQuest.id = nextId
        else delete choice.requiresQuest
      }
      for (const effects of [choice.effects, choice.partialEffects, choice.failEffects]) {
        if (!effects) continue
        for (let index = effects.length - 1; index >= 0; index--) {
          const effect = effects[index]
          if ((effect.t === 'quest' || effect.t === 'done') && effect.id === oldId) {
            if (nextId) effect.id = nextId
            else effects.splice(index, 1)
          }
        }
      }
    }
  }
}
function updateStageReferences(questId: string, oldStage: string, nextStage: string) {
  for (const object of documentState.objects) {
    const behavior = object.behavior
    if (!behavior) continue
    if (behavior.kind === 'trigger' && behavior.id === 'quest_stage' && behavior.target === questId && behavior.stage === oldStage) behavior.stage = nextStage
    if (behavior.kind !== 'npc' || !behavior.dialogueGraph) continue
    for (const node of Object.values(behavior.dialogueGraph.nodes)) for (const choice of node.choices) {
      if (choice.requiresQuest?.id === questId && choice.requiresQuest.stage === oldStage) choice.requiresQuest.stage = nextStage
      for (const effects of [choice.effects, choice.partialEffects, choice.failEffects]) for (const effect of effects ?? []) if (effect.t === 'quest' && effect.id === questId && effect.stage === oldStage) effect.stage = nextStage
    }
  }
}
function updateOutcomeReferences(questId: string, oldOutcome: string, nextOutcome: string) {
  for (const object of documentState.objects) {
    const behavior = object.behavior
    if (behavior?.kind !== 'npc' || !behavior.dialogueGraph) continue
    for (const node of Object.values(behavior.dialogueGraph.nodes)) for (const choice of node.choices) {
      for (const effects of [choice.effects, choice.partialEffects, choice.failEffects]) for (const effect of effects ?? []) if (effect.t === 'done' && effect.id === questId && effect.outcome === oldOutcome) effect.outcome = nextOutcome
    }
  }
}
function renderQuestEditor() {
  if (!questEditorElement) return
  questEditorElement.replaceChildren()
  const questChanged = () => { changed(); renderInspector() }
  const quests = documentState.quests ?? []
  const toolbar = document.createElement('div'); toolbar.className = 'grid gap-1'
  const picker = document.createElement('select')
  const none = document.createElement('option'); none.value = ''; none.textContent = quests.length ? 'Выберите квест уровня' : 'Нет авторских квестов'; picker.append(none)
  for (const quest of quests) { const option = document.createElement('option'); option.value = quest.id; option.textContent = `${quest.cat} · ${quest.title}`; picker.append(option) }
  if (!selectedQuestId || !quests.some((quest) => quest.id === selectedQuestId)) selectedQuestId = quests[0]?.id ?? null
  picker.value = selectedQuestId ?? ''
  picker.addEventListener('change', () => { selectedQuestId = picker.value || null; renderQuestEditor() })
  toolbar.append(picker)
  const buttons = document.createElement('div'); buttons.className = 'flex gap-1'
  const addQuest = document.createElement('button'); addQuest.type = 'button'; addQuest.textContent = '+ Новый квест'
  addQuest.addEventListener('click', () => {
    pushUndo(); const list = documentState.quests ??= []
    let index = list.length + 1; while (QUESTS[`level_quest_${index}`] || list.some((quest) => quest.id === `level_quest_${index}`)) index++
    const quest: LevelQuest = { id: `level_quest_${index}`, title: 'Новый квест', cat: 'Побочное', desc: 'Описание авторского квеста.', stages: { start: 'Начать квест.' }, outcomes: {} }
    list.push(quest); selectedQuestId = quest.id; questChanged()
  })
  buttons.append(addQuest)
  const removeQuest = document.createElement('button'); removeQuest.type = 'button'; removeQuest.textContent = 'Удалить'; removeQuest.disabled = !selectedQuestId
  removeQuest.addEventListener('click', () => {
    if (!selectedQuestId) return
    pushUndo(); const oldId = selectedQuestId; documentState.quests = (documentState.quests ?? []).filter((quest) => quest.id !== oldId)
    if (documentState.quests.length === 0) delete documentState.quests
    updateQuestReferences(oldId, null); selectedQuestId = documentState.quests?.[0]?.id ?? null; questChanged()
  })
  buttons.append(removeQuest); toolbar.append(buttons); questEditorElement.append(toolbar)
  const quest = quests.find((item) => item.id === selectedQuestId)
  if (!quest) return
  const idInput = document.createElement('input'); idInput.value = quest.id; idInput.maxLength = 60; idInput.pattern = '[a-zA-Z0-9_-]+'
  idInput.addEventListener('change', () => {
    const next = idInput.value.trim()
    if (!/^[a-zA-Z0-9_-]{1,60}$/.test(next) || !!QUESTS[next] || quests.some((item) => item !== quest && item.id === next)) { idInput.value = quest.id; return }
    if (next === quest.id) return
    pushUndo(); const old = quest.id; quest.id = next; updateQuestReferences(old, next); selectedQuestId = next; questChanged()
  })
  questEditorElement.append(field('ID квеста', idInput))
  const title = document.createElement('input'); title.value = quest.title; title.maxLength = 120
  title.addEventListener('change', () => { pushUndo(); quest.title = title.value; questChanged() })
  questEditorElement.append(field('Название', title))
  const category = document.createElement('input'); category.value = quest.cat; category.maxLength = 80
  category.addEventListener('change', () => { pushUndo(); quest.cat = category.value; questChanged() })
  questEditorElement.append(field('Категория', category))
  const description = document.createElement('textarea'); description.rows = 3; description.maxLength = 2000; description.value = quest.desc
  description.addEventListener('change', () => { pushUndo(); quest.desc = description.value; questChanged() })
  questEditorElement.append(field('Описание', description))
  const markerRow = document.createElement('div'); markerRow.className = 'triplet'
  const markerInputs = ([0, 1] as const).map((axis) => {
    const input = document.createElement('input'); input.type = 'number'; input.step = '0.5'; input.min = '-10000'; input.max = '10000'; input.value = quest.marker ? String(quest.marker[axis]) : ''; input.placeholder = axis === 0 ? 'X' : 'Z'; input.title = axis === 0 ? 'Маркер X' : 'Маркер Z'
    input.addEventListener('change', () => {
      if (markerInputs.every((field) => field.value === '')) { pushUndo(); delete quest.marker; questChanged(); return }
      const values = markerInputs.map((field) => field.value === '' ? 0 : Number(field.value))
      if (values.some((value) => !Number.isFinite(value) || Math.abs(value) > 10000)) { input.value = quest.marker ? String(quest.marker[axis]) : ''; return }
      pushUndo(); quest.marker = [values[0], values[1]]; questChanged()
    })
    return input
  })
  markerRow.append(...markerInputs); questEditorElement.append(field('Маркер карты X/Z', markerRow))
  const stagesHeader = document.createElement('strong'); stagesHeader.textContent = 'Этапы'; questEditorElement.append(stagesHeader)
  for (const [stageId, text] of Object.entries(quest.stages)) {
    const stagePanel = document.createElement('div'); stagePanel.className = 'grid gap-1 border-l-2 border-amber-700/50 pl-2'
    const key = document.createElement('input'); key.value = stageId; key.maxLength = 60; key.pattern = '[a-zA-Z0-9_-]+'
    key.addEventListener('change', () => {
      const next = key.value.trim()
      if (!/^[a-zA-Z0-9_-]{1,60}$/.test(next) || (next !== stageId && Object.prototype.hasOwnProperty.call(quest.stages, next))) { key.value = stageId; return }
      if (next === stageId) return
      pushUndo(); const reordered = Object.fromEntries(Object.entries(quest.stages).map(([id, value]) => [id === stageId ? next : id, value])); quest.stages = reordered; updateStageReferences(quest.id, stageId, next); questChanged()
    })
    stagePanel.append(field('ID этапа', key))
    const stageText = document.createElement('textarea'); stageText.rows = 2; stageText.maxLength = 1000; stageText.value = text
    stageText.addEventListener('change', () => { pushUndo(); quest.stages[stageId] = stageText.value; questChanged() })
    stagePanel.append(field('Текст этапа', stageText))
    const removeStage = document.createElement('button'); removeStage.type = 'button'; removeStage.textContent = 'Удалить этап'; removeStage.disabled = Object.keys(quest.stages).length <= 1
    removeStage.addEventListener('click', () => {
      pushUndo(); const next = Object.keys(quest.stages).find((id) => id !== stageId)!
      updateStageReferences(quest.id, stageId, next); delete quest.stages[stageId]; questChanged()
    })
    stagePanel.append(removeStage); questEditorElement.append(stagePanel)
  }
  const addStage = document.createElement('button'); addStage.type = 'button'; addStage.textContent = '+ Добавить этап'; addStage.disabled = Object.keys(quest.stages).length >= 50
  addStage.addEventListener('click', () => { pushUndo(); let index = Object.keys(quest.stages).length + 1; while (quest.stages[`stage_${index}`]) index++; quest.stages[`stage_${index}`] = 'Описание этапа.'; questChanged() })
  questEditorElement.append(addStage)
  const outcomesHeader = document.createElement('strong'); outcomesHeader.textContent = 'Исходы'; questEditorElement.append(outcomesHeader)
  const outcomes = quest.outcomes ?? {}
  for (const [outcomeId, text] of Object.entries(outcomes)) {
    const outcomePanel = document.createElement('div'); outcomePanel.className = 'grid gap-1 border-l-2 border-sky-800/60 pl-2'
    const key = document.createElement('input'); key.value = outcomeId; key.maxLength = 60; key.pattern = '[a-zA-Z0-9_-]+'
    key.addEventListener('change', () => {
      const next = key.value.trim()
      if (!/^[a-zA-Z0-9_-]{1,60}$/.test(next) || (next !== outcomeId && Object.prototype.hasOwnProperty.call(outcomes, next))) { key.value = outcomeId; return }
      if (next === outcomeId) return
      pushUndo(); const reordered = Object.fromEntries(Object.entries(outcomes).map(([id, value]) => [id === outcomeId ? next : id, value])); quest.outcomes = reordered; updateOutcomeReferences(quest.id, outcomeId, next); questChanged()
    })
    outcomePanel.append(field('ID исхода', key))
    const outcomeText = document.createElement('textarea'); outcomeText.rows = 2; outcomeText.maxLength = 1000; outcomeText.value = text
    outcomeText.addEventListener('change', () => { pushUndo(); (quest.outcomes ??= {})[outcomeId] = outcomeText.value; questChanged() })
    outcomePanel.append(field('Описание исхода', outcomeText))
    const removeOutcome = document.createElement('button'); removeOutcome.type = 'button'; removeOutcome.textContent = 'Удалить исход'
    removeOutcome.addEventListener('click', () => { pushUndo(); delete outcomes[outcomeId]; if (Object.keys(outcomes).length === 0) delete quest.outcomes; questChanged() })
    outcomePanel.append(removeOutcome); questEditorElement.append(outcomePanel)
  }
  const addOutcome = document.createElement('button'); addOutcome.type = 'button'; addOutcome.textContent = '+ Добавить исход'; addOutcome.disabled = Object.keys(outcomes).length >= 50
  addOutcome.addEventListener('click', () => { pushUndo(); let index = Object.keys(outcomes).length + 1; while (outcomes[`outcome_${index}`]) index++; (quest.outcomes ??= {})[`outcome_${index}`] = 'Описание исхода.'; questChanged() })
  questEditorElement.append(addOutcome)
}
function renderWallInspectorControls(object: LevelObject) {
  if (!object.wall) return
  const section = document.createElement('div'); section.className = 'group wall-inspector'
  const heading = document.createElement('div'); heading.className = 'panel-title'; heading.textContent = `Стена · проёмы ${object.wall.openings.length}/32`; section.append(heading)
  for (const kind of ['door', 'window'] as const) {
    const add = document.createElement('button'); add.type = 'button'; add.textContent = kind === 'door' ? '+ Дверной проём' : '+ Оконный проём'
    add.disabled = object.wall.openings.length >= 32
    add.addEventListener('click', () => {
      const opening = createWallOpening(object.scale, object.wall!.openings, kind)
      if (!opening) { setStatus('Не удалось добавить проём: проверьте длину сегмента и свободное место', true); return }
      pushUndo(); object.wall!.openings.push(opening); changed(); replaceVisual(object)
    })
    section.append(add)
  }
  for (const opening of object.wall.openings) {
    const panel = document.createElement('div'); panel.className = 'wall-opening-editor'
    const title = document.createElement('strong'); title.textContent = opening.kind === 'door' ? 'Дверь' : 'Окно'; panel.append(title)
    const inputFor = (label: string, value: number, max: number, step: number) => {
      const input = document.createElement('input'); input.type = 'number'; input.min = '0'; input.max = String(max); input.step = String(step); input.value = value.toFixed(2)
      panel.append(field(label, input))
      return input
    }
    const offset = inputFor('От начала стены, м', opening.offset * object.scale[0], object.scale[0], 0.05)
    const width = inputFor('Ширина, м', opening.width * object.scale[0], object.scale[0], 0.05)
    const height = inputFor('Высота, м', opening.height * object.scale[1], object.scale[1], 0.05)
    const sill = inputFor('Подоконник, м', opening.sill * object.scale[1], object.scale[1], 0.05)
    sill.disabled = opening.kind === 'door'
    const apply = () => {
      const values = [Number(offset.value), Number(width.value), Number(height.value), Number(sill.value)]
      if (values.some((value) => !Number.isFinite(value))) { renderInspector(); return }
      const next = { ...opening, offset: values[0] / object.scale[0], width: values[1] / object.scale[0], height: values[2] / object.scale[1], sill: values[3] / object.scale[1] }
      const updated = object.wall!.openings.map((candidate) => candidate.id === opening.id ? next : candidate)
      if (!isValidWallOpenings(object.scale, updated)) { setStatus('Проёмы не должны выходить за стену или пересекаться; минимальный размер — 0,4 м', true); renderInspector(); return }
      if (next.offset === opening.offset && next.width === opening.width && next.height === opening.height && next.sill === opening.sill) return
      pushUndo(); object.wall!.openings = updated; changed(); replaceVisual(object)
    }
    for (const input of [offset, width, height, sill]) input.addEventListener('change', apply)
    if (opening.kind === 'door') {
      const installDoor = document.createElement('button'); installDoor.type = 'button'; installDoor.className = opening.door ? 'primary' : ''; installDoor.textContent = opening.door ? 'Игровая дверь установлена' : 'Установить игровую дверь'
      installDoor.setAttribute('aria-pressed', String(opening.door === true))
      installDoor.addEventListener('click', () => {
        pushUndo()
        if (opening.door) delete opening.door
        else opening.door = true
        changed(); replaceVisual(object)
      })
      panel.append(installDoor)
    } else {
      const installWindow = document.createElement('button'); installWindow.type = 'button'; installWindow.className = opening.window ? 'primary' : ''; installWindow.textContent = opening.window ? 'Рама и стекло установлены' : 'Установить раму и стекло'
      installWindow.setAttribute('aria-pressed', String(opening.window === true))
      installWindow.addEventListener('click', () => {
        pushUndo()
        if (opening.window) delete opening.window
        else opening.window = true
        changed(); replaceVisual(object)
      })
      panel.append(installWindow)
    }
    const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'danger'; remove.textContent = 'Удалить проём'
    remove.addEventListener('click', () => { pushUndo(); object.wall!.openings = object.wall!.openings.filter((candidate) => candidate.id !== opening.id); changed(); replaceVisual(object) })
    panel.append(remove); section.append(panel)
  }
  inspectorElement.append(section)
}
function renderInspector() {
  const object = documentState.objects.find((item) => item.id === selectedId)
  inspectorElement.replaceChildren()
  if (!object) {
    inspectorElement.className = 'empty'
    inspectorElement.textContent = 'Выберите объект в списке или на сцене.'
    return
  }
  inspectorElement.className = ''
  const name = document.createElement('input'); name.id = 'inspector-object-name'; name.value = object.name; name.maxLength = 120
  name.addEventListener('change', () => { pushUndo(); object.name = name.value || object.model; const root = roots.get(object.id); if (root) root.name = object.name; renderObjectList(); changed() })
  inspectorElement.append(field('Имя', name))
  const objectId = document.createElement('input'); objectId.value = object.id; objectId.maxLength = 80; objectId.pattern = '[a-zA-Z0-9_-]+'
  objectId.addEventListener('change', () => {
    const nextId = objectId.value.trim()
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(nextId) || documentState.objects.some((candidate) => candidate !== object && candidate.id === nextId)) { objectId.value = object.id; return }
    if (nextId === object.id) return
    pushUndo()
    const oldId = object.id
    const oldRoot = roots.get(oldId)
    if (oldRoot) { scene.remove(oldRoot); disposeTree(oldRoot); roots.delete(oldId) }
    if (isolatedObjectId === oldId) isolatedObjectId = nextId
    object.id = nextId
    const nextRoot = createVisual(object); roots.set(nextId, nextRoot); scene.add(nextRoot); selectedId = nextId
    changed(); selectObject(nextId)
  })
  inspectorElement.append(field('ID объекта', objectId))
  if (object.behavior) {
    const model = document.createElement('div'); model.className = 'small'; model.textContent = 'Игровой объект (эскиз в редакторе)'
    inspectorElement.append(field('Модель', model))
    if (object.behavior.kind === 'trigger') {
      const openGraph = document.createElement('button'); openGraph.type = 'button'; openGraph.className = 'blueprint-open'; openGraph.textContent = object.behavior.graph ? 'Открыть Blueprint-граф' : 'Создать Blueprint-граф'
      openGraph.addEventListener('click', () => document.querySelector<HTMLButtonElement>('.workspace-modes button:nth-child(4)')?.click())
      inspectorElement.append(openGraph)
    }
  } else if (object.runtimeComponent) {
    const componentLabel = document.createElement('div'); componentLabel.className = 'small'; componentLabel.textContent = `Компонент runtime · ${object.runtimeComponent}`
    inspectorElement.append(field('Модель', componentLabel))
    const material = document.createElement('select')
    const local = document.createElement('option'); local.value = ''; local.textContent = 'Материал источника'; material.append(local)
    for (const asset of documentState.materials ?? []) { const option = document.createElement('option'); option.value = asset.id; option.textContent = `${asset.name} · общий`; material.append(option) }
    material.value = object.materialId ?? ''
    material.addEventListener('change', () => { pushUndo(); if (material.value) { object.materialId = material.value; delete object.color; delete object.roughness; delete object.metalness } else delete object.materialId; changed(); replaceVisual(object) })
    inspectorElement.append(field('Материал компонента', material))
    for (const [key, label] of [['roughness', 'Шероховатость'], ['metalness', 'Металличность']] as const) {
      const input = document.createElement('input'); input.type = 'number'; input.min = '0'; input.max = '1'; input.step = '0.05'; input.value = object[key] === undefined ? '' : String(object[key]); input.placeholder = 'материал источника'; input.disabled = !!object.materialId
      input.addEventListener('change', () => { const value = input.value.trim(); const next = value ? Number(value) : undefined; if (next !== undefined && (!Number.isFinite(next) || next < 0 || next > 1)) return; pushUndo(); if (next === undefined) delete object[key]; else object[key] = next; changed(); replaceVisual(object) })
      inspectorElement.append(field(label, input))
    }
  } else if (object.assembly) {
    const assemblyLabel = document.createElement('div'); assemblyLabel.className = 'small'; assemblyLabel.textContent = `Составная модель · ${object.assembly.name} · ${object.assembly.parts.length} деталей`
    inspectorElement.append(field('Модель', assemblyLabel))
    const editAssembly = document.createElement('button'); editAssembly.type = 'button'; editAssembly.textContent = 'Редактировать составную модель'
    editAssembly.addEventListener('click', () => startModelAuthoring(object.assembly!.name, object.assembly))
    inspectorElement.append(editAssembly)
  } else {
    const model = document.createElement('select')
    for (const value of modelOptions) { const option = document.createElement('option'); option.value = value; option.textContent = MODEL_LABELS[value] ?? value; model.append(option) }
    model.value = object.model
    model.addEventListener('change', () => {
      const oldIsLight = object.model === 'pointLight' || object.model === 'spotLight'
      const nextIsLight = model.value === 'pointLight' || model.value === 'spotLight'
      if (nextIsLight && !oldIsLight && documentState.objects.filter((item) => item.model === 'pointLight' || item.model === 'spotLight').length >= MAX_LEVEL_LIGHTS) {
        model.value = object.model; setStatus(`Лимит источников света: ${MAX_LEVEL_LIGHTS}`, true); return
      }
      pushUndo(); object.model = model.value as EditorModel
      if (object.model !== 'box') delete object.wall
      if (nextIsLight) {
        delete object.materialId
        object.scale = [1, 1, 1]
        object.color = '#ffd49a'; object.lightIntensity = 2; object.lightDistance = 12
        if (object.model === 'spotLight') { object.lightAngle = 35; object.lightPenumbra = 0.3 }
        else { delete object.lightAngle; delete object.lightPenumbra }
      } else {
        delete object.lightIntensity; delete object.lightDistance; delete object.lightAngle; delete object.lightPenumbra
        if (PRIMITIVE_MODELS.includes(object.model as typeof PRIMITIVE_MODELS[number])) object.color = primitiveColor(object.model)
        else object.color ??= '#ffffff'
      }
      if (object.model === 'barrel' || object.model === 'crate') object.variant = 'rust'
      else delete object.variant
      changed(); replaceVisual(object); renderObjectList()
    })
    inspectorElement.append(field('Модель', model))
    if (object.model !== 'pointLight' && object.model !== 'spotLight') {
      const material = document.createElement('select')
      const instance = document.createElement('option'); instance.value = ''; instance.textContent = 'Экземпляр · локальные свойства'; material.append(instance)
      for (const asset of documentState.materials ?? []) { const option = document.createElement('option'); option.value = asset.id; option.textContent = `${asset.name} · общий`; material.append(option) }
      material.value = object.materialId ?? ''
      material.addEventListener('change', () => {
        pushUndo()
        if (material.value) { object.materialId = material.value; delete object.color; delete object.roughness; delete object.metalness }
        else delete object.materialId
        changed(); replaceVisual(object)
      })
      inspectorElement.append(field('Материал', material))
      if (object.materialId) { const linked = document.createElement('p'); linked.className = 'small material-linked-note'; linked.textContent = 'Общие параметры редактируются во вкладке «Материалы» и обновляют все связанные объекты.'; inspectorElement.append(linked) }
      const createShared = document.createElement('button'); createShared.type = 'button'; createShared.textContent = object.materialId ? 'Открыть общий материал' : 'Создать общий материал из объекта'
      createShared.addEventListener('click', () => {
        if (object.materialId) { selectedMaterialId = object.materialId; document.querySelector<HTMLButtonElement>('.workspace-modes button:nth-child(3)')?.click() }
        else createMaterialFromSelection()
      })
      inspectorElement.append(createShared)
    }
    const collider = document.createElement('input'); collider.type = 'checkbox'; collider.checked = object.collider !== false
    collider.addEventListener('change', () => {
      pushUndo()
      if (collider.checked) delete object.collider
      else object.collider = false
      changed()
    })
    if (object.model !== 'pointLight' && object.model !== 'spotLight') inspectorElement.append(field('Твёрдая коллизия', collider))
    if (object.model !== 'pointLight' && object.model !== 'spotLight') for (const [key, label] of [['castShadow', 'Отбрасывает тень'], ['receiveShadow', 'Принимает тень']] as const) {
      const shadow = document.createElement('input'); shadow.type = 'checkbox'; shadow.checked = object[key] ?? true
      shadow.addEventListener('change', () => {
        pushUndo()
        if (shadow.checked) delete object[key]
        else object[key] = false
        changed(); replaceVisual(object)
      })
      inspectorElement.append(field(label, shadow))
    }
    if (object.model !== 'pointLight' && object.model !== 'spotLight') for (const [key, label] of [['roughness', 'Шероховатость'], ['metalness', 'Металличность']] as const) {
      const value = object[key]
      const input = document.createElement('input'); input.type = 'number'; input.min = '0'; input.max = '1'; input.step = '0.05'; input.value = value === undefined ? '' : String(value); input.placeholder = 'материал по умолчанию'; input.disabled = !!object.materialId
      input.addEventListener('change', () => {
        const raw = input.value.trim()
        const next = raw === '' ? undefined : Number(raw)
        if (next !== undefined && (!Number.isFinite(next) || next < 0 || next > 1)) { input.value = value === undefined ? '' : String(value); return }
        if (next === value) return
        pushUndo()
        if (next === undefined) delete object[key]
        else object[key] = next
        changed(); replaceVisual(object)
      })
      inspectorElement.append(field(label, input))
    }
    if (object.model === 'pointLight' || object.model === 'spotLight') {
      for (const [key, label, max, fallback, step] of [['lightIntensity', 'Интенсивность света', 20, 2, 0.1], ['lightDistance', 'Дальность света · 0 = бесконечно', 100, 12, 0.5]] as const) {
        const value = object[key]
        const input = document.createElement('input'); input.type = 'number'; input.min = '0'; input.max = String(max); input.step = String(step); input.value = String(value ?? fallback)
        input.addEventListener('change', () => {
          const raw = input.value.trim(); const next = raw === '' ? undefined : Number(raw)
          if (next !== undefined && (!Number.isFinite(next) || next < 0 || next > max)) { input.value = String(value ?? fallback); return }
          if (next === value) return
          pushUndo()
          if (next === undefined) delete object[key]
          else object[key] = next
          changed(); replaceVisual(object)
        })
        inspectorElement.append(field(label, input))
      }
      if (object.model === 'spotLight') {
        for (const [key, label, max, fallback, step] of [['lightAngle', 'Угол конуса °', 90, 35, 1], ['lightPenumbra', 'Мягкость края', 1, 0.3, 0.05]] as const) {
          const value = object[key]
          const input = document.createElement('input'); input.type = 'number'; input.min = key === 'lightAngle' ? '5' : '0'; input.max = String(max); input.step = String(step); input.value = String(value ?? fallback)
          input.addEventListener('change', () => {
            const raw = input.value.trim(); const next = raw === '' ? undefined : Number(raw); const min = key === 'lightAngle' ? 5 : 0
            if (next !== undefined && (!Number.isFinite(next) || next < min || next > max)) { input.value = String(value ?? fallback); return }
            if (next === value) return
            pushUndo()
            if (next === undefined) delete object[key]
            else object[key] = next
            changed(); replaceVisual(object)
          })
          inspectorElement.append(field(label, input))
        }
      }
    }
    if (object.model === 'barrel' || object.model === 'crate') {
      const variant = document.createElement('select')
      const variants: Array<[string, string]> = object.model === 'barrel' ? [['rust', 'Ржавая'], ['fuel', 'Топливная'], ['rad', 'Радиационная']] : [['rust', 'Деревянная'], ['mil', 'Военная']]
      for (const [id, label] of variants) { const option = document.createElement('option'); option.value = id; option.textContent = label; variant.append(option) }
      variant.value = object.variant ?? 'rust'
      variant.addEventListener('change', () => { pushUndo(); object.variant = variant.value as LevelObject['variant']; changed(); replaceVisual(object) })
      inspectorElement.append(field('Вариант', variant))
    }
  }
  renderWallInspectorControls(object)
  if (!object.runtimeComponent && !object.assembly) {
  const role = document.createElement('select')
  for (const [value, label] of [['static', 'Статичная модель'], ['enemy', 'Враг из каталога'], ['npc', 'NPC из каталога'], ['pickup', 'Подбираемый предмет'], ['prop', 'Физический объект'], ['door', 'Дверь'],  ['container', 'Ящик припасов'], ['terminal', 'Терминал'], ['device', 'Устройство'], ['lift', 'Грузовой подъёмник'], ['trigger', 'Триггер события']]) {
    const option = document.createElement('option'); option.value = value; option.textContent = label; role.append(option)
  }
  role.value = object.behavior?.kind ?? 'static'
  role.addEventListener('change', () => {
    pushUndo()
    if (role.value === 'static') delete object.behavior
    else {
      delete object.wall
      const kind = role.value as LevelBehavior['kind']
      const choices = kind === 'enemy' ? ENEMY_OPTIONS : kind === 'npc' ? NPC_OPTIONS : kind === 'pickup' ? ITEM_OPTIONS : INTERACTIVE_OPTIONS[kind]
      object.behavior = { kind, id: choices[0][0] }
      object.name = choices[0][1]
      if (kind === 'enemy') object.behavior.scale = ENEMIES[object.behavior.id]?.scale ?? 1
      if (kind === 'npc') object.behavior.scale = NPCS[object.behavior.id]?.scale ?? 1
      if (kind === 'container' || kind === 'terminal' || kind === 'device') object.behavior.scale = 1
      if (kind === 'door') Object.assign(object.behavior, { width: 1.2, height: 2.2, doorMode: 'hinge', doorVariant: 'human', swing: 1, defaultOpen: false, locked: false })
      if (kind === 'container') object.behavior.loot = [['f_ration', 1]]
      if (kind === 'lift') Object.assign(object.behavior, { size: 2.4, travel: 2.7 })
      if (kind === 'trigger') object.behavior.radius = 2.5
      if (kind === 'pickup') object.behavior.amount = 1
      if (kind === 'prop') { object.behavior.scale = 1; object.behavior.variant = 'rust' }
      object.scale = [1, 1, 1]
      object.rotation[0] = 0; object.rotation[2] = 0
    }
    changed(); replaceVisual(object)
  })
  inspectorElement.append(field('Игровая роль', role))
  if (object.behavior) {
    const actorType = document.createElement('select')
    const choices = object.behavior.kind === 'enemy' ? ENEMY_OPTIONS : object.behavior.kind === 'npc' ? NPC_OPTIONS : object.behavior.kind === 'pickup' ? ITEM_OPTIONS : INTERACTIVE_OPTIONS[object.behavior.kind]
    for (const [id, label] of choices) { const option = document.createElement('option'); option.value = id; option.textContent = label; actorType.append(option) }
    actorType.value = object.behavior.id
    actorType.addEventListener('change', () => {
      const oldId = object.behavior!.id
      const oldLabel = choices.find(([id]) => id === oldId)?.[1]
      const oldDefinition = object.behavior!.kind === 'enemy' ? ENEMIES[oldId] : object.behavior!.kind === 'npc' ? NPCS[oldId] : undefined
      const hadDefaultScale = oldDefinition !== undefined && object.behavior!.scale === (oldDefinition.scale ?? 1)
      const newLabel = choices.find(([id]) => id === actorType.value)?.[1]
      pushUndo(); object.behavior!.id = actorType.value
      if (oldLabel && object.name === oldLabel && newLabel) object.name = newLabel
      if (hadDefaultScale && newLabel && (object.behavior!.kind === 'enemy' || object.behavior!.kind === 'npc')) {
        const nextDefinition = object.behavior!.kind === 'enemy' ? ENEMIES[actorType.value] : NPCS[actorType.value]
        object.behavior!.scale = nextDefinition?.scale ?? 1
      }
      if (object.behavior!.kind === 'prop') object.behavior!.variant = 'rust'
      if (object.behavior!.kind === 'npc' && object.behavior!.dialogueNode && !DIALOGUES[actorType.value]?.nodes[object.behavior!.dialogueNode]) delete object.behavior!.dialogueNode
      if (object.behavior!.kind === 'trigger') {
        if (actorType.value === 'terminal') object.behavior!.target = 'admin'
        else if (actorType.value === 'quest_stage') { object.behavior!.target = 'main_power'; object.behavior!.stage = 'search' }
        else delete object.behavior!.target
        if (actorType.value !== 'message') delete object.behavior!.text
        if (actorType.value === 'set_flag') object.behavior!.flag = `flag_${object.id.slice(0, 50)}`
        else delete object.behavior!.flag
        if (actorType.value === 'effects') object.behavior!.effects = [{ t: 'msg', text: 'Событие активировано' }]
        else delete object.behavior!.effects
        if (actorType.value !== 'quest_stage') delete object.behavior!.stage
      }
      changed(); renderInspector()
    })
    const kindLabel = object.behavior.kind === 'enemy' ? 'Тип врага' : object.behavior.kind === 'npc' ? 'Персонаж' : object.behavior.kind === 'trigger' ? 'Действие триггера' : object.behavior.kind === 'pickup' ? 'Предмет' : 'Тип объекта'
    inspectorElement.append(field(kindLabel, actorType))
    const addBehaviorNumber = (label: string, key: 'width' | 'height' | 'size' | 'travel' | 'radius' | 'scale' | 'lockDifficulty' | 'hp' | 'amount', fallback: number, min: number, max: number, step: number) => {
      const input = document.createElement('input'); input.type = 'number'; input.min = String(min); input.max = String(max); input.step = String(step); input.value = String(object.behavior![key] ?? fallback)
      input.addEventListener('change', () => {
        const value = Number(input.value)
        if (!Number.isFinite(value) || value < min || value > max) { input.value = String(object.behavior![key] ?? fallback); return }
        pushUndo(); object.behavior![key] = value; changed(); replaceVisual(object)
      })
      inspectorElement.append(field(label, input))
    }
    const addBehaviorToggle = (label: string, key: 'defaultOpen' | 'locked' | 'raid' | 'alert' | 'wander' | 'hostile' | 'generic') => {
      const input = document.createElement('input'); input.type = 'checkbox'; input.checked = object.behavior![key] ?? false
      input.addEventListener('change', () => {
        pushUndo(); object.behavior![key] = input.checked
        if (key === 'locked' && !input.checked) { delete object.behavior!.lockDifficulty; delete object.behavior!.keyItem }
        changed(); renderInspector()
      })
      inspectorElement.append(field(label, input))
    }
    const addDoorChoice = (label: string, key: 'doorMode' | 'doorVariant' | 'swing', choices: Array<[string, string]>, fallback: string) => {
      const input = document.createElement('select')
      for (const [value, text] of choices) { const option = document.createElement('option'); option.value = value; option.textContent = text; input.append(option) }
      input.value = String(object.behavior![key] ?? fallback)
      input.addEventListener('change', () => {
        pushUndo()
        if (key === 'doorMode') object.behavior!.doorMode = input.value as 'hinge' | 'slide' | 'up'
        else if (key === 'doorVariant') object.behavior!.doorVariant = input.value as 'human' | 'apartment' | 'interior'
        else object.behavior!.swing = Number(input.value) as -1 | 1
        changed(); replaceVisual(object)
      })
      inspectorElement.append(field(label, input))
    }
    if (object.behavior.kind === 'pickup') addBehaviorNumber('Количество предметов', 'amount', 1, 1, 99, 1)
    if (object.behavior.kind === 'prop') {
      addBehaviorNumber('Размер', 'scale', 1, 0.5, 2.5, 0.1)
      const variant = document.createElement('select')
      const variants: Array<[string, string]> = object.behavior.id === 'barrel' ? [['rust', 'Ржавая'], ['fuel', 'Топливная'], ['rad', 'Радиационная']] : [['rust', 'Деревянная'], ['mil', 'Военная']]
      for (const [id, label] of variants) { const option = document.createElement('option'); option.value = id; option.textContent = label; variant.append(option) }
      variant.value = object.behavior.variant ?? 'rust'
      variant.addEventListener('change', () => { pushUndo(); object.behavior!.variant = variant.value as LevelBehavior['variant']; changed(); replaceVisual(object) })
      inspectorElement.append(field('Вариант физической модели', variant))
    }
    if (object.behavior.kind === 'enemy' || object.behavior.kind === 'npc') {
      const base = object.behavior.kind === 'enemy' ? ENEMIES[object.behavior.id] : NPCS[object.behavior.id]
      addBehaviorNumber('Масштаб актора', 'scale', base?.scale ?? 1, 0.5, 2.5, 0.1)
      addBehaviorNumber('Здоровье', 'hp', base?.hp ?? 50, 1, 5000, 1)
      if (object.behavior.kind === 'enemy') {
        addBehaviorToggle('Рейдовый враг', 'raid')
        addBehaviorToggle('Сразу настороже', 'alert')
        addBehaviorToggle('Свободно перемещается', 'wander')
        const route = document.createElement('div'); route.style.display = 'grid'; route.style.gap = '5px'
        const points = object.behavior.patrol ?? []
        points.forEach((point, pointIndex) => {
          const row = document.createElement('div'); row.style.display = 'grid'; row.style.gridTemplateColumns = '1fr 1fr 30px'; row.style.gap = '4px'
          point.forEach((coordinate, axis) => {
            const input = document.createElement('input'); input.type = 'number'; input.step = '0.5'; input.value = String(coordinate); input.title = axis === 0 ? 'Смещение X' : 'Смещение Z'
            input.addEventListener('change', () => {
              const value = Number(input.value)
              if (!Number.isFinite(value) || Math.abs(value) > 1000) { input.value = String(point[axis]); return }
              pushUndo(); point[axis] = value; changed()
            })
            row.append(input)
          })
          const removePoint = document.createElement('button'); removePoint.type = 'button'; removePoint.textContent = '×'; removePoint.disabled = points.length <= 2
          removePoint.addEventListener('click', () => { pushUndo(); points.splice(pointIndex, 1); changed(); renderInspector() })
          row.append(removePoint); route.append(row)
        })
        const routeActions = document.createElement('div'); routeActions.style.display = 'flex'; routeActions.style.gap = '5px'
        const addPoint = document.createElement('button'); addPoint.type = 'button'; addPoint.textContent = '+ Точка маршрута'; addPoint.disabled = points.length >= 16
        addPoint.addEventListener('click', () => {
          pushUndo()
          if (!object.behavior!.patrol) object.behavior!.patrol = [[-2, 0], [2, 0]]
          else { const last = object.behavior!.patrol[object.behavior!.patrol.length - 1]; object.behavior!.patrol.push([last[0] + 2, last[1]]) }
          changed(); renderInspector()
        })
        const clearRoute = document.createElement('button'); clearRoute.type = 'button'; clearRoute.textContent = 'Очистить'; clearRoute.disabled = points.length === 0
        clearRoute.addEventListener('click', () => { pushUndo(); delete object.behavior!.patrol; changed(); renderInspector() })
        routeActions.append(addPoint, clearRoute); route.append(routeActions)
        inspectorElement.append(field('Маршрут патруля · X/Z от актора', route))
      } else {
        addBehaviorToggle('Враждебный NPC', 'hostile')
        addBehaviorToggle('Общий житель (без сюжетного удаления)', 'generic')
        const npcBase = NPCS[object.behavior.id]
        const profile = object.behavior.npcProfile ?? {}
        const setNpcProfile = (key: keyof LevelNpcProfile, value: unknown) => {
          pushUndo()
          const next = object.behavior!.npcProfile ??= {}
          if (value === undefined) delete next[key]
          else (next as Record<string, unknown>)[key] = value
          if (Object.keys(next).length === 0) delete object.behavior!.npcProfile
          changed(); replaceVisual(object)
        }
        const npcRole = document.createElement('input'); npcRole.maxLength = 80; npcRole.value = profile.role ?? npcBase?.role ?? ''; npcRole.placeholder = 'Роль персонажа'
        npcRole.addEventListener('change', () => setNpcProfile('role', npcRole.value === (npcBase?.role ?? '') ? undefined : npcRole.value || undefined))
        inspectorElement.append(field('Роль персонажа', npcRole))
        const faction = document.createElement('select')
        const defaultFaction = document.createElement('option'); defaultFaction.value = ''; defaultFaction.textContent = `По каталогу (${npcBase?.faction ?? 'settlers'})`; faction.append(defaultFaction)
        for (const definition of FACTIONS) { const option = document.createElement('option'); option.value = definition.id; option.textContent = definition.name; faction.append(option) }
        faction.value = profile.faction ?? ''
        faction.addEventListener('change', () => setNpcProfile('faction', faction.value ? faction.value as 'settlers' | 'cult' | 'machines' | 'raiders' : undefined))
        inspectorElement.append(field('Фракция NPC', faction))
        const npcColor = document.createElement('input'); npcColor.type = 'color'; npcColor.value = profile.color ?? npcBase?.color ?? '#ffffff'
        npcColor.addEventListener('change', () => setNpcProfile('color', npcColor.value === (npcBase?.color ?? '') ? undefined : npcColor.value))
        inspectorElement.append(field('Цвет одежды / корпуса', npcColor))
        const npcSkin = document.createElement('input'); npcSkin.type = 'color'; npcSkin.value = profile.skin ?? npcBase?.skin ?? '#d4b498'
        npcSkin.addEventListener('change', () => setNpcProfile('skin', npcSkin.value === (npcBase?.skin ?? '') ? undefined : npcSkin.value))
        inspectorElement.append(field('Цвет кожи', npcSkin))
        const npcBio = document.createElement('textarea'); npcBio.rows = 3; npcBio.maxLength = 1000; npcBio.value = profile.bio ?? npcBase?.bio ?? ''; npcBio.placeholder = 'Краткая биография'
        npcBio.addEventListener('change', () => setNpcProfile('bio', npcBio.value === (npcBase?.bio ?? '') ? undefined : npcBio.value || undefined))
        inspectorElement.append(field('Биография', npcBio))
        const robot = document.createElement('select')
        for (const [value, label] of [['', `По каталогу (${npcBase?.robot ? 'робот' : 'человек'})`], ['false', 'Человек'], ['true', 'Робот']]) { const option = document.createElement('option'); option.value = value; option.textContent = label; robot.append(option) }
        robot.value = profile.robot === undefined ? '' : String(profile.robot)
        robot.addEventListener('change', () => setNpcProfile('robot', robot.value === '' ? undefined : robot.value === 'true'))
        inspectorElement.append(field('Тип модели NPC', robot))
        const lootControls = document.createElement('div'); lootControls.className = 'grid gap-1'
        const npcLoot = object.behavior.npcLoot
        if (npcLoot) {
          npcLoot.forEach((entry, index) => {
            const row = document.createElement('div'); row.style.display = 'grid'; row.style.gridTemplateColumns = 'minmax(0,1fr) 64px 30px'; row.style.gap = '4px'
            const item = document.createElement('select')
            for (const [itemId, label] of ITEM_OPTIONS) { const option = document.createElement('option'); option.value = itemId; option.textContent = label; item.append(option) }
            item.value = entry[0]
            item.addEventListener('change', () => { pushUndo(); entry[0] = item.value; changed() })
            const count = document.createElement('input'); count.type = 'number'; count.min = '1'; count.max = '99'; count.step = '1'; count.value = String(entry[1])
            count.addEventListener('change', () => { const value = Number(count.value); if (!Number.isInteger(value) || value < 1 || value > 99) { count.value = String(entry[1]); return }; pushUndo(); entry[1] = value; changed() })
            const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = '×'; remove.addEventListener('click', () => { pushUndo(); object.behavior!.npcLoot!.splice(index, 1); changed(); renderInspector() })
            row.append(item, count, remove); lootControls.append(row)
          })
          const addNpcLoot = document.createElement('button'); addNpcLoot.type = 'button'; addNpcLoot.textContent = 'Добавить добычу'; addNpcLoot.disabled = npcLoot.length >= 12
          addNpcLoot.addEventListener('click', () => { pushUndo(); object.behavior!.npcLoot!.push([ITEM_OPTIONS[0][0], 1]); changed(); renderInspector() })
          lootControls.append(addNpcLoot)
          const resetNpcLoot = document.createElement('button'); resetNpcLoot.type = 'button'; resetNpcLoot.textContent = 'Использовать каталог добычи'
          resetNpcLoot.addEventListener('click', () => { pushUndo(); delete object.behavior!.npcLoot; changed(); renderInspector() })
          lootControls.append(resetNpcLoot)
        } else {
          const enableNpcLoot = document.createElement('button'); enableNpcLoot.type = 'button'; enableNpcLoot.textContent = 'Переопределить список добычи'
          enableNpcLoot.addEventListener('click', () => { pushUndo(); object.behavior!.npcLoot = (npcBase?.loot ?? []).map(([id, amount]) => [id, amount]); changed(); renderInspector() })
          lootControls.append(enableNpcLoot)
        }
        inspectorElement.append(field('Добыча NPC', lootControls))
        const dialogue = DIALOGUES[object.behavior.id]
        if (dialogue) {
          const graph = object.behavior.dialogueGraph
          const node = document.createElement('select')
          const defaultNode = document.createElement('option'); defaultNode.value = ''; defaultNode.textContent = 'По умолчанию (по состоянию игры)'; node.append(defaultNode)
          for (const id of Object.keys(dialogue.nodes)) { const option = document.createElement('option'); option.value = id; option.textContent = id; node.append(option) }
          node.value = graph || object.behavior.dialogueText ? '' : object.behavior.dialogueNode ?? ''
          node.addEventListener('change', () => {
            pushUndo()
            delete object.behavior!.dialogueGraph
            if (node.value) { object.behavior!.dialogueNode = node.value; delete object.behavior!.dialogueText }
            else delete object.behavior!.dialogueNode
            changed(); renderInspector()
          })
          inspectorElement.append(field('Начало каталожного диалога', node))
          const customDialogue = document.createElement('textarea'); customDialogue.rows = 3; customDialogue.maxLength = 2000; customDialogue.placeholder = 'Одна собственная реплика'; customDialogue.value = graph ? '' : object.behavior.dialogueText ?? ''
          customDialogue.addEventListener('change', () => {
            pushUndo()
            delete object.behavior!.dialogueGraph
            if (customDialogue.value) { object.behavior!.dialogueText = customDialogue.value; delete object.behavior!.dialogueNode }
            else delete object.behavior!.dialogueText
            changed(); renderInspector()
          })
          inspectorElement.append(field('Одиночная авторская реплика', customDialogue))

          const graphToggle = document.createElement('button'); graphToggle.type = 'button'; graphToggle.textContent = graph ? 'Вернуться к стандартному диалогу' : 'Создать ветвящийся диалог'
          graphToggle.addEventListener('click', () => {
            pushUndo()
            if (graph) delete object.behavior!.dialogueGraph
            else {
              delete object.behavior!.dialogueNode; delete object.behavior!.dialogueText
              object.behavior!.dialogueGraph = { entry: 'node_1', nodes: { node_1: { text: 'Новая реплика NPC', choices: [] } } }
            }
            changed(); renderInspector()
          })
          inspectorElement.append(graphToggle)
          if (graph) {
            const graphEditor = document.createElement('div'); graphEditor.className = 'grid gap-2 border border-stone-700 p-2 mt-2'
            const entrySelect = document.createElement('select')
            for (const id of Object.keys(graph.nodes)) { const option = document.createElement('option'); option.value = id; option.textContent = id; entrySelect.append(option) }
            entrySelect.value = graph.entry
            entrySelect.addEventListener('change', () => { pushUndo(); graph.entry = entrySelect.value; changed() })
            graphEditor.append(field('Узел входа', entrySelect))
            for (const [nodeId, authoredNode] of Object.entries(graph.nodes)) {
              const nodePanel = document.createElement('div'); nodePanel.className = 'grid gap-1 border-t border-stone-700 pt-2'
              const nodeHeading = document.createElement('strong'); nodeHeading.textContent = `Узел: ${nodeId}`; nodePanel.append(nodeHeading)
              const nodeText = document.createElement('textarea'); nodeText.rows = 3; nodeText.maxLength = 2000; nodeText.value = authoredNode.text; nodeText.placeholder = 'Реплика персонажа'
              nodeText.addEventListener('change', () => { pushUndo(); authoredNode.text = nodeText.value; changed() })
              nodePanel.append(field('Текст', nodeText))
              const speaker = document.createElement('input'); speaker.maxLength = 80; speaker.value = authoredNode.speaker ?? ''; speaker.placeholder = 'Имя говорящего (необязательно)'
              speaker.addEventListener('change', () => { pushUndo(); if (speaker.value) authoredNode.speaker = speaker.value; else delete authoredNode.speaker; changed() })
              nodePanel.append(field('Говорящий', speaker))
              authoredNode.choices.forEach((choice, choiceIndex) => {
                const choicePanel = document.createElement('div'); choicePanel.className = 'grid gap-1 border-l-2 border-amber-700/50 pl-2'
                const choiceText = document.createElement('input'); choiceText.maxLength = 500; choiceText.value = choice.text; choiceText.placeholder = 'Текст ответа игрока'
                choiceText.addEventListener('change', () => { pushUndo(); choice.text = choiceText.value; changed() })
                choicePanel.append(field(`Ответ ${choiceIndex + 1}`, choiceText))
                const target = document.createElement('select')
                const finish = document.createElement('option'); finish.value = ''; finish.textContent = 'Завершить разговор'; target.append(finish)
                for (const targetId of Object.keys(graph.nodes)) { const option = document.createElement('option'); option.value = targetId; option.textContent = `Перейти: ${targetId}`; target.append(option) }
                target.value = choice.next ?? ''
                target.addEventListener('change', () => { pushUndo(); if (target.value) { choice.next = target.value; delete choice.end } else { delete choice.next; choice.end = true }; changed() })
                choicePanel.append(field('Переход', target))
                const requires = document.createElement('input'); requires.maxLength = 60; requires.pattern = '[a-zA-Z0-9_-]{1,60}'; requires.value = choice.requiresFlag ?? ''; requires.placeholder = 'Флаг, нужный для показа ответа'
                requires.addEventListener('change', () => { pushUndo(); if (requires.value) choice.requiresFlag = requires.value; else delete choice.requiresFlag; changed() })
                choicePanel.append(field('Условие-флаг', requires))
                const itemRequirement = document.createElement('select')
                const anyItem = document.createElement('option'); anyItem.value = ''; anyItem.textContent = 'Без требования предмета'; itemRequirement.append(anyItem)
                for (const [itemId, itemDef] of Object.entries(ITEMS)) { const option = document.createElement('option'); option.value = itemId; option.textContent = itemDef.name; itemRequirement.append(option) }
                itemRequirement.value = choice.requiresItem ?? ''
                itemRequirement.addEventListener('change', () => { pushUndo(); if (itemRequirement.value) choice.requiresItem = itemRequirement.value; else delete choice.requiresItem; changed() })
                choicePanel.append(field('Нужен предмет', itemRequirement))
                const requiredSkill = document.createElement('select')
                const noSkillRequirement = document.createElement('option'); noSkillRequirement.value = ''; noSkillRequirement.textContent = 'Без требования навыка'; requiredSkill.append(noSkillRequirement)
                for (const skill of SKILLS) { const option = document.createElement('option'); option.value = skill.id; option.textContent = skill.name; requiredSkill.append(option) }
                requiredSkill.value = choice.requiresSkill?.skill ?? ''
                requiredSkill.addEventListener('change', () => {
                  pushUndo()
                  if (requiredSkill.value) choice.requiresSkill = { skill: requiredSkill.value as typeof SKILLS[number]['id'], level: choice.requiresSkill?.level ?? 40 }
                  else delete choice.requiresSkill
                  changed(); renderInspector()
                })
                choicePanel.append(field('Нужный навык', requiredSkill))
                if (choice.requiresSkill) {
                  const skillLevel = document.createElement('input'); skillLevel.type = 'number'; skillLevel.min = '0'; skillLevel.max = '100'; skillLevel.step = '1'; skillLevel.value = String(choice.requiresSkill.level)
                  skillLevel.addEventListener('change', () => { const value = Number(skillLevel.value); if (!Number.isInteger(value) || value < 0 || value > 100) { skillLevel.value = String(choice.requiresSkill!.level); return }; pushUndo(); choice.requiresSkill!.level = value; changed() })
                  choicePanel.append(field('Минимальный навык', skillLevel))
                }
                const questRequirement = document.createElement('select')
                const anyQuest = document.createElement('option'); anyQuest.value = ''; anyQuest.textContent = 'Без требования этапа'; questRequirement.append(anyQuest)
                for (const [questId, questDef] of Object.entries(questCatalog())) { const option = document.createElement('option'); option.value = questId; option.textContent = `${questDef.cat} · ${questDef.title}`; questRequirement.append(option) }
                questRequirement.value = choice.requiresQuest?.id ?? ''
                questRequirement.addEventListener('change', () => {
                  pushUndo()
                  if (questRequirement.value) { const questDef = questCatalog()[questRequirement.value]; choice.requiresQuest = { id: questRequirement.value, stage: choice.requiresQuest?.stage && questDef.stages[choice.requiresQuest.stage] ? choice.requiresQuest.stage : Object.keys(questDef.stages)[0] } }
                  else delete choice.requiresQuest
                  changed(); renderInspector()
                })
                choicePanel.append(field('Требуемый квест', questRequirement))
                if (choice.requiresQuest) {
                  const requiredStage = document.createElement('select')
                  for (const [stageId, description] of Object.entries(questCatalog()[choice.requiresQuest.id].stages)) { const option = document.createElement('option'); option.value = stageId; option.textContent = `${stageId} · ${description.slice(0, 48)}`; requiredStage.append(option) }
                  requiredStage.value = choice.requiresQuest.stage
                  requiredStage.addEventListener('change', () => { pushUndo(); choice.requiresQuest!.stage = requiredStage.value; changed() })
                  choicePanel.append(field('Точный этап', requiredStage))
                }
                const moneyRequirement = document.createElement('input'); moneyRequirement.type = 'number'; moneyRequirement.min = '0'; moneyRequirement.max = '100000'; moneyRequirement.step = '1'; moneyRequirement.value = choice.requiresMoney === undefined ? '' : String(choice.requiresMoney); moneyRequirement.placeholder = 'Без денежного порога'
                moneyRequirement.addEventListener('change', () => { if (!moneyRequirement.value) { pushUndo(); delete choice.requiresMoney; changed(); return }; const value = Number(moneyRequirement.value); if (!Number.isInteger(value) || value < 0 || value > 100000) { moneyRequirement.value = choice.requiresMoney === undefined ? '' : String(choice.requiresMoney); return }; pushUndo(); choice.requiresMoney = value; changed() })
                choicePanel.append(field('Минимум кредитов', moneyRequirement))
                const checkSkill = document.createElement('select')
                const noCheck = document.createElement('option'); noCheck.value = ''; noCheck.textContent = 'Без проверки навыка'; checkSkill.append(noCheck)
                for (const skill of SKILLS) { const option = document.createElement('option'); option.value = skill.id; option.textContent = skill.name; checkSkill.append(option) }
                checkSkill.value = choice.check?.skill ?? ''
                checkSkill.addEventListener('change', () => {
                  pushUndo()
                  if (checkSkill.value) {
                    const checkId = choice.check?.id ?? `dl_${object.id.slice(0, 20)}_${nodeId.slice(0, 20)}_${choiceIndex + 1}`
                    choice.check = { skill: checkSkill.value as typeof SKILLS[number]['id'], difficulty: choice.check?.difficulty ?? 40, id: checkId }
                  } else { delete choice.check; delete choice.partial; delete choice.fail }
                  changed(); renderInspector()
                })
                choicePanel.append(field('Проверка навыка', checkSkill))
                if (choice.check) {
                  const difficulty = document.createElement('input'); difficulty.type = 'number'; difficulty.min = '1'; difficulty.max = '100'; difficulty.step = '1'; difficulty.value = String(choice.check.difficulty)
                  difficulty.addEventListener('change', () => { const value = Number(difficulty.value); if (!Number.isInteger(value) || value < 1 || value > 100) { difficulty.value = String(choice.check!.difficulty); return }; pushUndo(); choice.check!.difficulty = value; changed() })
                  choicePanel.append(field('Сложность проверки', difficulty))
                  for (const [outcome, label] of [['partial', 'Переход при частичном успехе'], ['fail', 'Переход при неудаче']] as const) {
                    const route = document.createElement('select')
                    const fallback = document.createElement('option'); fallback.value = ''; fallback.textContent = outcome === 'partial' ? 'Как при успехе' : 'Остаться на текущем узле'; route.append(fallback)
                    for (const targetId of Object.keys(graph.nodes)) { const option = document.createElement('option'); option.value = targetId; option.textContent = `Перейти: ${targetId}`; route.append(option) }
                    route.value = choice[outcome] ?? ''
                    route.addEventListener('change', () => { pushUndo(); if (route.value) choice[outcome] = route.value; else delete choice[outcome]; changed() })
                    choicePanel.append(field(label, route))
                  }
                }
                const sets = document.createElement('input'); sets.maxLength = 60; sets.pattern = '[a-zA-Z0-9_-]{1,60}'; sets.value = choice.setFlag ?? ''; sets.placeholder = 'Флаг, который установит ответ'
                sets.addEventListener('change', () => { pushUndo(); if (sets.value) choice.setFlag = sets.value; else delete choice.setFlag; changed() })
                choicePanel.append(field('Установить флаг', sets))
                const renderEffectList = (property: 'effects' | 'partialEffects' | 'failEffects', heading: string) => {
                  const effectGroup = document.createElement('div'); effectGroup.className = 'grid gap-1 border-t border-stone-700 pt-1'
                  const title = document.createElement('strong'); title.textContent = heading; effectGroup.append(title)
                  const effects = choice[property] ?? []
                  effects.forEach((effect, effectIndex) => {
                    const effectBox = document.createElement('div'); effectBox.className = 'grid gap-1 border-l-2 border-sky-800/60 pl-2'
                    const typeSelect = document.createElement('select')
                    for (const [typeId, typeLabel] of EFFECT_TYPES) { const option = document.createElement('option'); option.value = typeId; option.textContent = typeLabel; typeSelect.append(option) }
                    typeSelect.value = effect.t
                    typeSelect.addEventListener('change', () => { pushUndo(); effects[effectIndex] = defaultEffect(typeSelect.value as Eff['t'], questCatalog()); changed(); renderInspector() })
                    effectBox.append(field('Игровой эффект', typeSelect))
                    for (const [key, value] of Object.entries(effect)) {
                      if (key === 't') continue
                      let control: HTMLElement
                      const options = key === 'stage' && effect.t === 'quest'
                        ? Object.keys(questCatalog()[effect.id].stages).map((stageId) => [stageId, stageId] as [string, string])
                        : effectFieldOptions(effect, key, questCatalog())
                      if (options) {
                        const select = document.createElement('select')
                        if (!options.some(([id]) => id === String(value))) { const existing = document.createElement('option'); existing.value = String(value); existing.textContent = String(value); select.append(existing) }
                        for (const [optionId, label] of options) { const option = document.createElement('option'); option.value = optionId; option.textContent = label; select.append(option) }
                        select.value = effect.t === 'flag' && key === 'v' ? String(value) : String(value)
                        select.addEventListener('change', () => {
                          pushUndo()
                          const target = effect as unknown as Record<string, unknown>
                          target[key] = effect.t === 'flag' && key === 'v' ? select.value === 'true' : select.value
                          if (effect.t === 'quest' && key === 'id') target.stage = Object.keys(questCatalog()[select.value].stages)[0]
                          changed()
                          if (effect.t === 'quest' && key === 'id') renderInspector()
                        })
                        control = select
                      } else if (typeof value === 'number') {
                        const input = document.createElement('input'); input.type = 'number'; input.step = effect.t === 'power' ? '0.1' : '1'; input.value = String(value)
                        const min = effect.t === 'power' || effect.t === 'xp' ? 0 : ['rep', 'approval', 'econ'].includes(effect.t) ? -100 : -100000
                        const max = effect.t === 'power' ? 1 : ['rep', 'approval', 'econ'].includes(effect.t) ? 100 : 100000
                        input.min = String(min); input.max = String(max)
                        input.addEventListener('change', () => {
                          const next = Number(input.value)
                          if (!Number.isFinite(next) || next < min || next > max || (effect.t !== 'power' && !Number.isInteger(next))) { input.value = String(value); return }
                          pushUndo(); (effect as unknown as Record<string, unknown>)[key] = next; changed()
                        })
                        control = input
                      } else if (typeof value === 'boolean') {
                        const select = document.createElement('select')
                        for (const [boolValue, label] of [['true', 'Да'], ['false', 'Нет']]) { const option = document.createElement('option'); option.value = boolValue; option.textContent = label; select.append(option) }
                        select.value = String(value)
                        select.addEventListener('change', () => { pushUndo(); (effect as unknown as Record<string, unknown>)[key] = select.value === 'true'; changed() })
                        control = select
                      } else {
                        const input = document.createElement('input'); input.type = 'text'; input.maxLength = key === 'text' ? 2000 : 120; input.value = String(value)
                        input.addEventListener('change', () => { pushUndo(); (effect as unknown as Record<string, unknown>)[key] = input.value; changed() })
                        control = input
                      }
                      effectBox.append(field(EFFECT_FIELD_LABELS[key] ?? key, control))
                    }
                    const removeEffect = document.createElement('button'); removeEffect.type = 'button'; removeEffect.textContent = 'Удалить эффект'
                    removeEffect.addEventListener('click', () => { pushUndo(); effects.splice(effectIndex, 1); changed(); renderInspector() })
                    effectBox.append(removeEffect); effectGroup.append(effectBox)
                  })
                  const addEffect = document.createElement('button'); addEffect.type = 'button'; addEffect.textContent = 'Добавить игровой эффект'; addEffect.disabled = effects.length >= 12
                  addEffect.addEventListener('click', () => { pushUndo(); effects.push(defaultEffect('flag', questCatalog())); choice[property] = effects; changed(); renderInspector() })
                  effectGroup.append(addEffect); choicePanel.append(effectGroup)
                }
                renderEffectList('effects', 'Эффекты при успехе')
                renderEffectList('partialEffects', 'Эффекты при частичном успехе')
                renderEffectList('failEffects', 'Эффекты при неудаче')
                const removeChoice = document.createElement('button'); removeChoice.type = 'button'; removeChoice.textContent = 'Удалить ответ'
                removeChoice.addEventListener('click', () => { pushUndo(); authoredNode.choices.splice(choiceIndex, 1); changed(); renderInspector() })
                choicePanel.append(removeChoice); nodePanel.append(choicePanel)
              })
              const nodeActions = document.createElement('div'); nodeActions.className = 'flex gap-2'
              const addChoice = document.createElement('button'); addChoice.type = 'button'; addChoice.textContent = 'Добавить ответ'; addChoice.disabled = authoredNode.choices.length >= 20
              addChoice.addEventListener('click', () => { pushUndo(); authoredNode.choices.push({ text: 'Новый ответ', end: true }); changed(); renderInspector() })
              nodeActions.append(addChoice)
              if (Object.keys(graph.nodes).length > 1) {
                const removeNode = document.createElement('button'); removeNode.type = 'button'; removeNode.textContent = 'Удалить узел'
                removeNode.addEventListener('click', () => {
                  pushUndo(); delete graph.nodes[nodeId]
                  if (graph.entry === nodeId) graph.entry = Object.keys(graph.nodes)[0]
                  for (const remaining of Object.values(graph.nodes)) for (const choice of remaining.choices) {
                    if (choice.next === nodeId) { delete choice.next; choice.end = true }
                    if (choice.partial === nodeId) delete choice.partial
                    if (choice.fail === nodeId) delete choice.fail
                  }
                  changed(); renderInspector()
                })
                nodeActions.append(removeNode)
              }
              nodePanel.append(nodeActions); graphEditor.append(nodePanel)
            }
            const addNode = document.createElement('button'); addNode.type = 'button'; addNode.textContent = 'Добавить узел'; addNode.disabled = Object.keys(graph.nodes).length >= 100
            addNode.addEventListener('click', () => {
              pushUndo(); let index = Object.keys(graph.nodes).length + 1; while (graph.nodes[`node_${index}`]) index++
              graph.nodes[`node_${index}`] = { text: 'Новая реплика NPC', choices: [] }
              changed(); renderInspector()
            })
            graphEditor.append(addNode); inspectorElement.append(graphEditor)
          }
        }
      }
    }
    if (object.behavior.kind === 'door') {
      addBehaviorNumber('Ширина двери', 'width', 1.2, 0.5, 8, 0.1)
      addBehaviorNumber('Высота двери', 'height', 2.2, 0.5, 8, 0.1)
      addDoorChoice('Механизм', 'doorMode', [['hinge', 'На петлях'], ['slide', 'Сдвижная'], ['up', 'Подъёмная']], 'hinge')
      addDoorChoice('Внешний вид', 'doorVariant', [['human', 'Стандартная'], ['apartment', 'Жилая'], ['interior', 'Межкомнатная']], 'human')
      addDoorChoice('Направление открывания', 'swing', [['1', 'Вправо'], ['-1', 'Влево']], '1')
      addBehaviorToggle('Открыта при старте', 'defaultOpen')
      addBehaviorToggle('Заперта', 'locked')
      if (object.behavior.locked) {
        addBehaviorNumber('Сложность замка', 'lockDifficulty', 35, 10, 100, 5)
        const keyItem = document.createElement('select')
        const noKey = document.createElement('option'); noKey.value = ''; noKey.textContent = 'Только отмычка'; keyItem.append(noKey)
        for (const [id, item] of Object.entries(ITEMS).filter(([, item]) => item.cat === 'key')) { const option = document.createElement('option'); option.value = id; option.textContent = item.name; keyItem.append(option) }
        keyItem.value = object.behavior.keyItem ?? ''
        keyItem.addEventListener('change', () => { pushUndo(); if (keyItem.value) object.behavior!.keyItem = keyItem.value; else delete object.behavior!.keyItem; changed() })
        inspectorElement.append(field('Ключ', keyItem))
      }
    }
    if (object.behavior.kind === 'container') {
      addBehaviorNumber('Размер ящика', 'scale', 1, 0.5, 2.5, 0.1)
      const lootBox = document.createElement('div'); lootBox.style.display = 'grid'; lootBox.style.gap = '5px'
      const loot = object.behavior.loot ?? [['f_ration', 1] as [string, number]]
      object.behavior.loot = loot
      loot.forEach((entry, index) => {
        const row = document.createElement('div'); row.style.display = 'grid'; row.style.gridTemplateColumns = 'minmax(0,1fr) 64px 30px'; row.style.gap = '4px'
        const item = document.createElement('select')
        for (const [id, definition] of Object.entries(ITEMS)) { const option = document.createElement('option'); option.value = id; option.textContent = definition.name; item.append(option) }
        item.value = entry[0]
        item.addEventListener('change', () => { pushUndo(); (object.behavior!.loot ??= [['f_ration', 1]])[index][0] = item.value; changed() })
        const count = document.createElement('input'); count.type = 'number'; count.min = '1'; count.max = '99'; count.step = '1'; count.value = String(entry[1])
        count.addEventListener('change', () => {
          const value = Number(count.value)
          if (!Number.isInteger(value) || value < 1 || value > 99) { count.value = String(entry[1]); return }
          pushUndo(); (object.behavior!.loot ??= [['f_ration', 1]])[index][1] = value; changed()
        })
        const removeLoot = document.createElement('button'); removeLoot.type = 'button'; removeLoot.textContent = '×'; removeLoot.title = 'Удалить предмет'
        removeLoot.addEventListener('click', () => { pushUndo(); object.behavior!.loot!.splice(index, 1); changed(); renderInspector() })
        row.append(item, count, removeLoot); lootBox.append(row)
      })
      const addLoot = document.createElement('button'); addLoot.type = 'button'; addLoot.textContent = '+ Добавить предмет'; addLoot.disabled = loot.length >= 12
      addLoot.addEventListener('click', () => { pushUndo(); (object.behavior!.loot ??= []).push(['f_ration', 1]); changed(); renderInspector() })
      lootBox.append(addLoot); inspectorElement.append(field('Содержимое ящика', lootBox))
    }
    if (object.behavior.kind === 'terminal') {
      const terminalBehavior = object.behavior
      const terminalToggle = document.createElement('button'); terminalToggle.type = 'button'; terminalToggle.textContent = terminalBehavior.terminalDef ? 'Удалить переопределение (вернуть каталог)' : 'Создать собственный экран терминала'
      terminalToggle.addEventListener('click', () => {
        pushUndo()
        if (terminalBehavior.terminalDef) delete terminalBehavior.terminalDef
        else terminalBehavior.terminalDef = JSON.parse(JSON.stringify(TERMINALS[terminalBehavior.id])) as TermDef
        changed(); renderInspector()
      })
      inspectorElement.append(terminalToggle)
      const terminalDef = terminalBehavior.terminalDef
      if (terminalDef) {
        const setTerminalField = <K extends keyof TermDef>(key: K, value: TermDef[K]) => { pushUndo(); terminalDef[key] = value; changed() }
        const title = document.createElement('input'); title.maxLength = 120; title.value = terminalDef.title
        title.addEventListener('change', () => setTerminalField('title', title.value))
        inspectorElement.append(field('Заголовок', title))
        const header = document.createElement('input'); header.maxLength = 240; header.value = terminalDef.header
        header.addEventListener('change', () => setTerminalField('header', header.value))
        inspectorElement.append(field('Подзаголовок', header))
        const medium = document.createElement('select')
        for (const [value, label] of [['crt', 'Электронный экран'], ['paper', 'Бумажный документ']]) { const option = document.createElement('option'); option.value = value; option.textContent = label; medium.append(option) }
        medium.value = terminalDef.medium ?? 'crt'
        medium.addEventListener('change', () => { setTerminalField('medium', medium.value === 'paper' ? 'paper' : undefined); renderInspector() })
        inspectorElement.append(field('Носитель', medium))
        const hack = document.createElement('input'); hack.type = 'number'; hack.min = '1'; hack.max = '100'; hack.step = '1'; hack.value = terminalDef.hack === undefined ? '' : String(terminalDef.hack); hack.placeholder = 'Без блокировки взломом'
        hack.addEventListener('change', () => {
          if (!hack.value) { setTerminalField('hack', undefined); return }
          const value = Number(hack.value); if (!Number.isInteger(value) || value < 1 || value > 100) { hack.value = terminalDef.hack === undefined ? '' : String(terminalDef.hack); return }
          setTerminalField('hack', value)
        })
        inspectorElement.append(field('Сложность взлома', hack))
        const jsonField = (parent: HTMLElement, label: string, value: unknown, write: (next: any) => void, shape: 'array' | 'object') => {
          const input = document.createElement('textarea'); input.rows = 4; input.spellcheck = false; input.value = value === undefined ? '' : JSON.stringify(value, null, 2)
          input.placeholder = shape === 'array' ? '[]' : '{}'
          input.addEventListener('change', () => {
            try {
              const parsed = input.value.trim() ? JSON.parse(input.value) : undefined
              if (parsed !== undefined && (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed) !== (shape === 'array'))) throw new Error('Неверная JSON-структура')
              pushUndo(); write(parsed)
              if (!isLevelDocument(documentState)) { write(value); throw new Error('Данные не прошли проверку схемы') }
              changed(); renderInspector()
            } catch (error) {
              input.value = value === undefined ? '' : JSON.stringify(value, null, 2)
              setStatus(error instanceof Error ? error.message : 'Некорректный JSON', true)
            }
          })
          parent.append(field(label, input))
        }
        const entriesTitle = document.createElement('strong'); entriesTitle.textContent = 'Записи'; inspectorElement.append(entriesTitle)
        terminalDef.entries.forEach((entry, entryIndex) => {
          const panel = document.createElement('div'); panel.className = 'grid gap-1 border-l-2 border-emerald-800/60 pl-2'
          const id = document.createElement('input'); id.maxLength = 60; id.pattern = '[a-zA-Z0-9_-]+'; id.value = entry.id
          id.addEventListener('change', () => {
            if (!/^[a-zA-Z0-9_-]{1,60}$/.test(id.value) || terminalDef.entries.some((other, index) => index !== entryIndex && other.id === id.value)) { id.value = entry.id; return }
            pushUndo(); entry.id = id.value; changed()
          })
          panel.append(field('ID записи', id))
          const entryTitle = document.createElement('input'); entryTitle.maxLength = 120; entryTitle.value = entry.title
          entryTitle.addEventListener('change', () => { pushUndo(); entry.title = entryTitle.value; changed() })
          panel.append(field('Заголовок записи', entryTitle))
          const body = document.createElement('textarea'); body.rows = 5; body.maxLength = 4000; body.value = entry.body
          body.addEventListener('change', () => { pushUndo(); entry.body = body.value; changed() })
          panel.append(field('Текст записи', body))
          const need = document.createElement('select')
          const noNeed = document.createElement('option'); noNeed.value = ''; noNeed.textContent = 'Читается свободно'; need.append(noNeed)
          for (const skill of SKILLS) { const option = document.createElement('option'); option.value = skill.id; option.textContent = skill.name; need.append(option) }
          need.value = entry.need?.[0] ?? ''
          need.addEventListener('change', () => { pushUndo(); if (need.value) entry.need = [need.value as typeof SKILLS[number]['id'], entry.need?.[1] ?? 30]; else delete entry.need; changed(); renderInspector() })
          panel.append(field('Требуемый навык', need))
          if (entry.need) {
            const threshold = document.createElement('input'); threshold.type = 'number'; threshold.min = '0'; threshold.max = '100'; threshold.step = '1'; threshold.value = String(entry.need[1])
            threshold.addEventListener('change', () => { const value = Number(threshold.value); if (!Number.isInteger(value) || value < 0 || value > 100) { threshold.value = String(entry.need![1]); return }; pushUndo(); entry.need![1] = value; changed() })
            panel.append(field('Уровень навыка', threshold))
          }
          const locked = document.createElement('input'); locked.maxLength = 500; locked.value = entry.locked ?? ''; locked.placeholder = 'Текст, если запись закрыта'
          locked.addEventListener('change', () => { pushUndo(); if (locked.value) entry.locked = locked.value; else delete entry.locked; changed() })
          panel.append(field('Сообщение блокировки', locked))
          jsonField(panel, 'Эффекты при чтении · JSON', entry.eff ?? [], (next) => { if (Array.isArray(next) && next.length) entry.eff = next; else delete entry.eff }, 'array')
          const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Удалить запись'; remove.disabled = terminalDef.entries.length <= 1
          remove.addEventListener('click', () => { pushUndo(); terminalDef.entries.splice(entryIndex, 1); changed(); renderInspector() })
          panel.append(remove); inspectorElement.append(panel)
        })
        const addEntry = document.createElement('button'); addEntry.type = 'button'; addEntry.textContent = '+ Добавить запись'; addEntry.disabled = terminalDef.entries.length >= 60
        addEntry.addEventListener('click', () => { pushUndo(); let index = terminalDef.entries.length + 1; while (terminalDef.entries.some((entry) => entry.id === `entry_${index}`)) index++; terminalDef.entries.push({ id: `entry_${index}`, title: 'Новая запись', body: 'Текст записи.' }); changed(); renderInspector() })
        inspectorElement.append(addEntry)
        const actionsTitle = document.createElement('strong'); actionsTitle.textContent = 'Действия'; inspectorElement.append(actionsTitle)
        terminalDef.actions?.forEach((action, actionIndex) => {
          const panel = document.createElement('div'); panel.className = 'grid gap-1 border-l-2 border-amber-800/60 pl-2'
          const label = document.createElement('input'); label.maxLength = 160; label.value = action.label
          label.addEventListener('change', () => { pushUndo(); action.label = label.value; changed() })
          panel.append(field('Название действия', label))
          const msg = document.createElement('input'); msg.maxLength = 500; msg.value = action.msg ?? ''; msg.placeholder = 'Необязательное подтверждение'
          msg.addEventListener('change', () => { pushUndo(); if (msg.value) action.msg = msg.value; else delete action.msg; changed() })
          panel.append(field('Сообщение', msg))
          jsonField(panel, 'Условие · JSON', action.if, (next) => { if (next) action.if = next; else delete action.if }, 'object')
          jsonField(panel, 'Проверка навыка · JSON', action.check, (next) => { if (next) action.check = next; else delete action.check }, 'object')
          jsonField(panel, 'Игровые эффекты · JSON', action.eff, (next) => { if (Array.isArray(next)) action.eff = next }, 'array')
          const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Удалить действие'
          remove.addEventListener('click', () => { pushUndo(); terminalDef.actions!.splice(actionIndex, 1); if (!terminalDef.actions!.length) delete terminalDef.actions; changed(); renderInspector() })
          panel.append(remove); inspectorElement.append(panel)
        })
        const addAction = document.createElement('button'); addAction.type = 'button'; addAction.textContent = '+ Добавить действие'; addAction.disabled = (terminalDef.actions?.length ?? 0) >= 30
        addAction.addEventListener('click', () => { pushUndo(); (terminalDef.actions ??= []).push({ label: 'Новое действие', eff: [] }); changed(); renderInspector() })
        inspectorElement.append(addAction)
      }
    }
    if (object.behavior.kind === 'terminal' || object.behavior.kind === 'device') addBehaviorNumber('Размер объекта', 'scale', 1, 0.5, 2.5, 0.1)
    if (object.behavior.kind === 'lift') {
      addBehaviorNumber('Ширина платформы', 'size', 2.4, 1, 10, 0.25)
      addBehaviorNumber('Высота хода', 'travel', 2.7, 1, 30, 0.5)
    }
    if (object.behavior.kind === 'trigger') addBehaviorNumber('Радиус срабатывания', 'radius', 2.5, 0.5, 30, 0.25)
    if (object.behavior.kind === 'trigger' && object.behavior.id === 'message') {
      const message = document.createElement('input'); message.type = 'text'; message.maxLength = 240; message.placeholder = 'Текст сообщения'; message.value = object.behavior.text ?? ''
      message.addEventListener('change', () => { pushUndo(); object.behavior!.text = message.value; changed() })
      inspectorElement.append(field('Сообщение', message))
    }
    if (object.behavior.kind === 'trigger' && object.behavior.id === 'terminal') {
      const target = document.createElement('select')
      for (const [id, label] of INTERACTIVE_OPTIONS.terminal) { const option = document.createElement('option'); option.value = id; option.textContent = label; target.append(option) }
      target.value = object.behavior.target ?? 'admin'
      target.addEventListener('change', () => { pushUndo(); object.behavior!.target = target.value; changed() })
      inspectorElement.append(field('Открываемый экран', target))
    }
    if (object.behavior.kind === 'trigger' && object.behavior.id === 'quest_stage') {
      const quest = document.createElement('select')
      const questEntries = Object.entries(questCatalog())
      for (const [id, definition] of questEntries) { const option = document.createElement('option'); option.value = id; option.textContent = `${definition.cat} · ${definition.title}`; quest.append(option) }
      quest.value = object.behavior.target ?? 'main_power'
      quest.addEventListener('change', () => {
        pushUndo(); object.behavior!.target = quest.value; object.behavior!.stage = Object.keys(questCatalog()[quest.value].stages)[0]; changed(); renderInspector()
      })
      inspectorElement.append(field('Квест', quest))
      const stage = document.createElement('select')
      for (const [id, description] of Object.entries(questCatalog()[quest.value].stages)) { const option = document.createElement('option'); option.value = id; option.textContent = `${id} · ${description.slice(0, 72)}`; stage.append(option) }
      stage.value = object.behavior.stage ?? Object.keys(questCatalog()[quest.value].stages)[0]
      stage.addEventListener('change', () => { pushUndo(); object.behavior!.stage = stage.value; changed() })
      inspectorElement.append(field('Этап', stage))
    }
    if (object.behavior.kind === 'trigger' && object.behavior.id === 'set_flag') {
      const flagName = document.createElement('input'); flagName.type = 'text'; flagName.maxLength = 60; flagName.pattern = '[a-zA-Z0-9_-]+'
      flagName.value = object.behavior.flag ?? ''
      flagName.addEventListener('change', () => {
        if (!/^[a-zA-Z0-9_-]{1,60}$/.test(flagName.value)) { flagName.value = object.behavior!.flag ?? ''; return }
        pushUndo(); object.behavior!.flag = flagName.value; changed(); renderInspector()
      })
      inspectorElement.append(field('Локальный флаг', flagName))
    }
    if (object.behavior.kind === 'trigger' && object.behavior.id === 'effects') {
      const effects = document.createElement('textarea'); effects.rows = 7; effects.spellcheck = false; effects.value = JSON.stringify(object.behavior.effects ?? [], null, 2)
      effects.addEventListener('change', () => {
        const previous = object.behavior!.effects
        try {
          const parsed = JSON.parse(effects.value)
          if (!Array.isArray(parsed)) throw new Error('Ожидался JSON-массив эффектов')
          pushUndo(); object.behavior!.effects = parsed
          if (!isLevelDocument(documentState)) { object.behavior!.effects = previous; throw new Error('Эффекты не прошли проверку схемы') }
          changed(); renderInspector()
        } catch (error) {
          effects.value = JSON.stringify(previous ?? [], null, 2)
          setStatus(error instanceof Error ? error.message : 'Некорректный JSON', true)
        }
      })
      inspectorElement.append(field('Игровые эффекты · JSON', effects))
    }
    if (object.behavior.kind === 'trigger') {
      const require = document.createElement('select')
      const none = document.createElement('option'); none.value = ''; none.textContent = 'Без условия'; require.append(none)
      const flags = [...new Set(documentState.objects.flatMap((candidate) => candidate.id !== object.id && candidate.behavior?.kind === 'trigger' && candidate.behavior.id === 'set_flag' && candidate.behavior.flag ? [candidate.behavior.flag] : []))]
      if (object.behavior.requiresFlag && !flags.includes(object.behavior.requiresFlag)) flags.push(object.behavior.requiresFlag)
      for (const name of flags) { const option = document.createElement('option'); option.value = name; option.textContent = name; require.append(option) }
      require.value = object.behavior.requiresFlag ?? ''
      require.addEventListener('change', () => {
        pushUndo()
        if (require.value) object.behavior!.requiresFlag = require.value
        else delete object.behavior!.requiresFlag
        changed()
      })
      inspectorElement.append(field('Условие: нужен флаг', require))
    }
    const note = document.createElement('p'); note.className = 'small'; note.textContent = object.behavior.kind === 'enemy' || object.behavior.kind === 'npc'
      ? 'В тесте появится игровая модель с её штатным поведением и взаимодействием.'
      : object.behavior.kind === 'pickup' ? 'Предмет появится как физический игровой pickup и добавится в инвентарь при подборе.'
      : object.behavior.kind === 'prop' ? 'Подвижная физическая бочка или ящик; свойства соответствуют игровому объекту.'
      : object.behavior.kind === 'door' ? 'Штатная интерактивная дверь; взаимодействие открывает и закрывает её.'
        : object.behavior.kind === 'container' ? 'Штатный контейнер с одной порцией пайка.'
          : object.behavior.kind === 'terminal' ? 'Открывает выбранный экран игрового терминала.'
            : object.behavior.kind === 'device' ? 'Запускает действие выбранного игрового устройства.'
              : object.behavior.kind === 'lift' ? 'Штатный грузовой подъёмник с автоматическим маршрутом на 2,7 м вверх и обратно.'
                : object.behavior.id === 'quest_stage' ? 'Переходит к выбранному этапу существующего квеста; учитывает условие по локальному флагу.'
                : 'Срабатывает один раз при приближении игрока на 2,5 м.'
    inspectorElement.append(note)
  }
  }
  const addVector = (title: string, key: 'position' | 'rotation' | 'scale', factor = 1, suffix = '') => {
    const values = document.createElement('div'); values.className = 'triplet'
    const axes = object.behavior && key === 'rotation' ? [1] : [0, 1, 2]
    axes.forEach((index) => {
      const value = object[key][index]
      const input = document.createElement('input'); input.type = 'number'; input.step = key === 'rotation' ? '1' : '0.1'; input.value = String(key === 'rotation' ? THREE.MathUtils.radToDeg(value) : value); input.title = object.editorLocked ? 'Трансформ заблокирован · разблокируйте объект в иерархии' : ['X', 'Y', 'Z'][index]; input.disabled = object.editorLocked === true
      input.addEventListener('change', () => {
        const next = Number(input.value) * factor
        if (!Number.isFinite(next) || (key === 'scale' && next <= 0)) { input.value = String(value * factor); return }
        pushUndo(); object[key][index] = next; const root = roots.get(object.id); if (root) applyTransform(root, object); boxHelper.setFromObject(root ?? new THREE.Object3D()); changed(); updateHistoryButtons()
      })
      values.append(input)
    })
    const row = field(title, values)
    if (suffix) row.title = suffix
    inspectorElement.append(row)
  }
  addVector('Позиция', 'position')
  addVector('Вращение °', 'rotation', Math.PI / 180)
  if (!object.behavior && object.model !== 'pointLight' && object.model !== 'spotLight') addVector('Масштаб', 'scale')
  if (!object.behavior) {
    const color = document.createElement('input'); color.type = 'color'; color.value = object.color ?? (object.model === 'pointLight' || object.model === 'spotLight' ? '#ffd49a' : PRIMITIVE_MODELS.includes(object.model as typeof PRIMITIVE_MODELS[number]) ? primitiveColor(object.model) : '#ffffff'); color.disabled = !!object.materialId
    let colorHistorySaved = false
    color.addEventListener('input', () => {
      if (!colorHistorySaved) { pushUndo(); colorHistorySaved = true }
      object.color = color.value
      const root = roots.get(object.id)
      root?.traverse((node) => {
        if (node instanceof THREE.PointLight || node instanceof THREE.SpotLight) node.color.set(color.value)
        if (!(node instanceof THREE.Mesh)) return
        const materials = Array.isArray(node.material) ? node.material : [node.material]
        for (const material of materials) if ('color' in material) {
          const colored = material as THREE.Material & { color: THREE.Color }
          if (object.model === 'pointLight' || object.model === 'spotLight') colored.color.set(color.value)
          else {
            const base = (material.userData.levelEditorBaseColor as string | undefined) ?? '#ffffff'
            colored.color.set(base).multiply(new THREE.Color(color.value))
          }
        }
      })
      changed()
    })
    inspectorElement.append(field('Цвет', color, 'color-field'))
  }
  inspectorElement.append(document.createElement('hr'))
  const actions = document.createElement('div'); actions.className = 'actions'
  const duplicate = document.createElement('button'); duplicate.textContent = 'Дублировать'; duplicate.addEventListener('click', duplicateSelected)
  const ground = document.createElement('button'); ground.textContent = 'Поставить на пол'; ground.title = 'Совместить нижнюю границу объекта с уровнем пола'; ground.disabled = object.editorLocked === true; ground.addEventListener('click', putSelectedObjectOnGround)
  const remove = document.createElement('button'); remove.className = 'danger'; remove.textContent = 'Удалить'; remove.addEventListener('click', deleteSelected)
  actions.append(duplicate, ground, remove); inspectorElement.append(actions)
  const help = document.createElement('p'); help.className = 'small'; help.textContent = object.editorLocked ? 'Трансформ заблокирован: gizmo и числовые поля недоступны. Разблокируйте объект в иерархии.' : 'Поворот вводится в градусах. Трансформируйте выбранную модель gizmo-инструментом или числами выше.'
  inspectorElement.append(help)
}
function createProximityTrigger() {
  pushUndo()
  const object = makeObject('sphere')
  const anchor = documentState.objects.find((item) => item.id === selectedId)
  const origin = anchor?.position ?? documentState.spawn
  object.name = 'Триггер близости'
  object.position = [origin[0] + 2.5, origin[1], origin[2]]
  const behavior: LevelBehavior = { kind: 'trigger', id: 'message', radius: 2.5, text: 'Событие сработало' }
  behavior.graph = createLegacyTriggerGraph(behavior)
  object.behavior = behavior
  documentState.objects.push(object)
  roots.set(object.id, createVisual(object)); scene.add(roots.get(object.id)!)
  changed(); selectObject(object.id); focusSelected()
}
function alignObjectToSurface(object: LevelObject, root: THREE.Object3D, surfaceY: number) {
  root.updateMatrixWorld(true)
  const bounds = new THREE.Box3().setFromObject(root)
  if (bounds.isEmpty()) return
  object.position = positionObjectOnSurface(object.position, bounds.min.y, surfaceY)
  root.position.y = object.position[1]
  root.updateMatrixWorld(true)
}
function addFloorPlatform() {
  pushUndo()
  const floor = makeObject('box')
  const index = documentState.objects.filter((object) => object.name.startsWith('Платформа пола')).length + 1
  floor.name = `Платформа пола ${index}`
  floor.position = [documentState.spawn[0], -0.25, documentState.spawn[2]]
  floor.scale = [20, 0.5, 20]
  floor.color = '#69716b'
  const root = createVisual(floor)
  documentState.objects.push(floor)
  roots.set(floor.id, root); scene.add(root)
  changed(); selectObject(floor.id)
  setStatus('Добавлена платформа пола 20 × 20 · поверхность на высоте 0')
}
function putSelectedObjectOnGround() {
  const object = documentState.objects.find((item) => item.id === selectedId)
  const root = object ? roots.get(object.id) : undefined
  if (!object || !root) { setStatus('Сначала выберите объект', true); return }
  if (object.editorLocked) { setStatus('Сначала разблокируйте трансформ в иерархии', true); return }
  pushUndo()
  alignObjectToSurface(object, root, 0)
  changed()
  setStatus(`«${object.name}» поставлен на пол`)
}
function addModel(model: EditorModel, at?: Vec3Tuple) {
  if ((model === 'pointLight' || model === 'spotLight') && documentState.objects.filter((object) => object.model === 'pointLight' || object.model === 'spotLight').length >= MAX_LEVEL_LIGHTS) {
    setStatus(`Лимит источников света: ${MAX_LEVEL_LIGHTS}`, true)
    return
  }
  pushUndo()
  const object = makeObject(model)
  const surfaceY = at?.[1] ?? 0
  object.position = [at?.[0] ?? orbit.target.x, surfaceY, at?.[2] ?? orbit.target.z]
  const root = createVisual(object)
  if (model === 'pointLight' || model === 'spotLight') {
    object.position[1] = surfaceY + 1.5
    root.position.y = object.position[1]
  } else alignObjectToSurface(object, root, surfaceY)
  documentState.objects.push(object)
  roots.set(object.id, root); scene.add(root)
  changed(); selectObject(object.id)
}
function addAssemblyAsset(asset: AssetBrowserItem, at?: Vec3Tuple) {
  if (!isAssemblyAsset(asset)) return
  const assembly = modelAssemblyCache.get(asset.slice('assembly:'.length))!
  pushUndo()
  const object = makeObject('box')
  object.name = assembly.name
  object.scale = [1, 1, 1]
  const surfaceY = at?.[1] ?? 0
  object.position = [at?.[0] ?? orbit.target.x, surfaceY, at?.[2] ?? orbit.target.z]
  object.assembly = JSON.parse(JSON.stringify(assembly)) as ModelDocument
  const root = createVisual(object)
  alignObjectToSurface(object, root, surfaceY)
  documentState.objects.push(object)
  roots.set(object.id, root); scene.add(root)
  changed(); selectObject(object.id)
}
function addRuntimeAsset(asset: AssetBrowserItem, at?: Vec3Tuple) {
  const placement = runtimeAssetPlacement(asset)
  if (!placement) return
  pushUndo()
  const object = makeObject(placement.model)
  object.name = assetLabel(asset)
  object.behavior = placement.behavior
  const surfaceY = at?.[1] ?? documentState.spawn[1]
  object.position = [at?.[0] ?? orbit.target.x, surfaceY, at?.[2] ?? orbit.target.z]
  const root = createVisual(object)
  alignObjectToSurface(object, root, surfaceY)
  documentState.objects.push(object)
  roots.set(object.id, root); scene.add(root)
  changed(); selectObject(object.id)
}
function addAsset(asset: AssetBrowserItem, at?: Vec3Tuple) {
  if (isEditorModelAsset(asset)) addModel(asset, at)
  else if (isAssemblyAsset(asset)) addAssemblyAsset(asset, at)
  else addRuntimeAsset(asset, at)
}
function duplicateSelected() {
  const source = documentState.objects.find((object) => object.id === selectedId)
  if (!source) return
  pushUndo()
  const duplicate = copyDocument({ version: 1, name: documentState.name, spawn: documentState.spawn, objects: [source] }).objects[0]
  duplicate.id = uniqueId(); duplicate.name = `${source.name} — копия`; duplicate.position[0] += 0.5
  documentState.objects.push(duplicate)
  const root = createVisual(duplicate); roots.set(duplicate.id, root); scene.add(root)
  changed(); selectObject(duplicate.id)
}
function deleteSelected() {
  if (!selectedId) return
  pushUndo()
  const root = roots.get(selectedId)
  if (root) { scene.remove(root); disposeTree(root); roots.delete(selectedId) }
  documentState.objects = documentState.objects.filter((object) => object.id !== selectedId)
  wallVisualExtensions.delete(selectedId)
  if (isolatedObjectId === selectedId) isolatedObjectId = null
  selectedId = null
  refreshChangedWallVisuals()
  changed(); selectObject(null)
}
function undo() {
  const previous = history.undo(documentState); if (!previous) return
  documentState = previous; dirty = true; selectedId = null; rebuildSceneObjects(); updateHistoryButtons(); changed()
}
function redo() {
  const next = history.redo(documentState); if (!next) return
  documentState = next; dirty = true; selectedId = null; rebuildSceneObjects(); updateHistoryButtons(); changed()
}
function wallPointFromPointer(event: PointerEvent): Vec3Tuple | null {
  const rect = renderer.domElement.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return null
  pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
  raycaster.setFromCamera(pointer, camera)
  const point = raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3())
  if (!point) return null
  const gridPoint = snapPlacementPoint([point.x, 0, point.z], Number(editorGridStep.value))
  const step = Number(editorGridStep.value)
  const tolerance = Math.min(0.6, Math.max(0.15, step * 0.35))
  return snapPointToWallNetwork(gridPoint, documentState.objects, tolerance)
}
function updateWallPreview(end: Vec3Tuple | null) {
  if (!wallToolActive || !wallAnchor || !end) { wallPreview.visible = false; return }
  const transform = wallSegmentTransform(wallAnchor, end, editorSceneView.wallHeight, editorSceneView.wallThickness)
  if (!transform) { wallPreview.visible = false; return }
  wallPreview.visible = true
  wallPreview.position.set(...transform.position)
  wallPreview.scale.set(...transform.scale)
  wallPreview.rotation.set(...transform.rotation)
}
function setWallToolActive(active: boolean) {
  wallToolActive = active
  wallAnchor = null
  wallHoverPoint = null
  wallPreview.visible = false
  wallToolOptions.hidden = !active
  renderer.domElement.style.cursor = active ? 'crosshair' : ''
  const button = document.querySelector<HTMLButtonElement>('[data-command="draw-wall"]')
  button?.setAttribute('aria-pressed', String(active))
  viewport.dataset.wallTool = String(active)
  if (active) setStatus(`Стена: щёлкните начало и точки сегментов · ${editorSceneView.wallHeight} × ${editorSceneView.wallThickness} м · Esc — завершить`)
}
function refreshWallVisual(object: LevelObject) {
  const oldRoot = roots.get(object.id)
  if (oldRoot) {
    if (selectedId === object.id) transform.detach()
    scene.remove(oldRoot); disposeTree(oldRoot)
  }
  const root = createVisual(object)
  root.visible = isObjectVisibleInEditor(object)
  roots.set(object.id, root); scene.add(root)
}
function refreshChangedWallVisuals() {
  let reattachSelection = false
  const sameProfile = (left?: [number, number], right?: [number, number]) => left === undefined ? right === undefined : right !== undefined && Math.abs(left[0] - right[0]) <= 1e-4 && Math.abs(left[1] - right[1]) <= 1e-4
  for (const object of documentState.objects) {
    if (!object.wall) continue
    const previous = wallVisualExtensions.get(object.id)
    const next = wallEndpointExtensions(object, documentState.objects)
    const nextProfiles = wallEndpointProfiles(object, documentState.objects)
    const profilesChanged = previous && (!sameProfile(previous.joinProfiles.start, nextProfiles.start) || !sameProfile(previous.joinProfiles.end, nextProfiles.end))
    if (previous && (profilesChanged || Math.abs(previous.start - next.start) > 1e-4 || Math.abs(previous.end - next.end) > 1e-4)) {
      if (selectedId === object.id) reattachSelection = true
      refreshWallVisual(object)
    }
  }
  if (reattachSelection && selectedId) selectObject(selectedId)
}
function addWallSegment(start: Vec3Tuple, end: Vec3Tuple) {
  const transform = wallSegmentTransform(start, end, editorSceneView.wallHeight, editorSceneView.wallThickness)
  if (!transform) { setStatus('Сегмент стены слишком короткий (минимум 0,2 м)', true); return false }
  pushUndo()
  const wall = makeObject('box')
  const index = documentState.objects.filter((object) => object.name.startsWith('Стена ')).length + 1
  wall.name = `Стена ${index}`
  wall.position = transform.position
  wall.scale = transform.scale
  wall.rotation = transform.rotation
  wall.color = '#858a84'
  wall.collider = true
  wall.wall = { version: 1, openings: [] }
  documentState.objects.push(wall)
  refreshChangedWallVisuals()
  const root = createVisual(wall)
  roots.set(wall.id, root); scene.add(root)
  changed(); selectObject(wall.id)
  setStatus(`Добавлена стена ${transform.scale[0].toFixed(2)} × ${transform.scale[1].toFixed(2)} × ${transform.scale[2].toFixed(2)} м`)
  return true
}
function handleWallToolPointerDown(event: PointerEvent) {
  if (!wallToolActive || modelPreviewActive || modelAuthoringActive || event.button !== 0 || transform.dragging) return
  event.preventDefault(); event.stopImmediatePropagation()
  const point = wallPointFromPointer(event)
  if (!point) return
  wallHoverPoint = point
  if (!wallAnchor) {
    wallAnchor = point
    renderer.domElement.style.cursor = 'crosshair'
    setStatus(`Начало стены: ${point[0].toFixed(2)}, ${point[2].toFixed(2)} · щёлкните конец сегмента`)
    return
  }
  if (addWallSegment(wallAnchor, point)) wallAnchor = point
  updateWallPreview(point)
}
function handleWallToolPointerMove(event: PointerEvent) {
  if (!wallToolActive || modelPreviewActive || !wallAnchor) return
  wallHoverPoint = wallPointFromPointer(event)
  updateWallPreview(wallHoverPoint)
  renderer.domElement.style.cursor = 'crosshair'
}
function pointerSelect(event: PointerEvent) {
  if (modelPreviewActive || event.button !== 0 || transform.dragging) return
  const rect = renderer.domElement.getBoundingClientRect()
  pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
  raycaster.setFromCamera(pointer, camera)
  const hits = raycaster.intersectObjects([...roots.values()], true)
  let id: string | null = null
  for (const hit of hits) {
    let parent: THREE.Object3D | null = hit.object
    while (parent && !parent.userData.levelObjectId) parent = parent.parent
    if (parent) { id = parent.userData.levelObjectId as string; break }
  }
  selectObject(id)
}
let spawnDrag: { pointerId: number; mode: 'move' | 'rotate'; offsetX: number; offsetZ: number; y: number; startYaw: number; startAngle: number; changed: boolean; orbitEnabled: boolean } | null = null
function startSpawnMarkerDrag(event: PointerEvent) {
  if (modelPreviewActive || event.button !== 0 || transform.dragging) return
  const rect = renderer.domElement.getBoundingClientRect()
  pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
  raycaster.setFromCamera(pointer, camera)
  const markerHit = raycaster.intersectObject(spawnMarker, true)[0]
  if (!markerHit) return
  event.preventDefault(); event.stopImmediatePropagation()
  const [x, y, z] = documentState.spawn
  const planeY = y + 0.08
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY)
  const point = raycaster.ray.intersectPlane(plane, new THREE.Vector3())
  const mode = event.shiftKey || markerHit.object === spawnArrow ? 'rotate' : 'move'
  const startAngle = point ? Math.atan2(-(point.x - x), -(point.z - z)) : 0
  spawnDrag = { pointerId: event.pointerId, mode, offsetX: point ? x - point.x : 0, offsetZ: point ? z - point.z : 0, y, startYaw: documentState.spawnYaw ?? 0, startAngle, changed: false, orbitEnabled: orbit.enabled }
  orbit.enabled = false
  renderer.domElement.style.cursor = 'grabbing'
  try { renderer.domElement.setPointerCapture(event.pointerId) } catch { /* Pointer capture may be unavailable in synthetic events. */ }
}
function moveSpawnMarker(event: PointerEvent) {
  if (!spawnDrag) {
    if (modelPreviewActive) { renderer.domElement.style.cursor = ''; return }
    const hoverRect = renderer.domElement.getBoundingClientRect()
    pointer.set((event.clientX - hoverRect.left) / hoverRect.width * 2 - 1, -((event.clientY - hoverRect.top) / hoverRect.height) * 2 + 1)
    raycaster.setFromCamera(pointer, camera)
    const markerHit = raycaster.intersectObject(spawnMarker, true)[0]
    renderer.domElement.style.cursor = markerHit ? (markerHit.object === spawnArrow ? 'crosshair' : 'grab') : ''
    return
  }
  if (event.pointerId !== spawnDrag.pointerId) return
  renderer.domElement.style.cursor = spawnDrag.mode === 'rotate' ? 'crosshair' : 'grabbing'
  const rect = renderer.domElement.getBoundingClientRect()
  pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
  raycaster.setFromCamera(pointer, camera)
  const planeY = spawnDrag.y + 0.08
  const point = raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY), new THREE.Vector3())
  if (!point) return
  if (!spawnDrag.changed) pushUndo()
  if (spawnDrag.mode === 'rotate') {
    const angle = Math.atan2(-(point.x - documentState.spawn[0]), -(point.z - documentState.spawn[2]))
    let yaw = spawnDrag.startYaw + (angle - spawnDrag.startAngle) * 180 / Math.PI
    yaw = ((yaw + 180) % 360 + 360) % 360 - 180
    documentState.spawnYaw = yaw
    updateSpawnMarker()
  } else {
    documentState.spawn = [point.x + spawnDrag.offsetX, spawnDrag.y, point.z + spawnDrag.offsetZ]
    updateSpawnMarker()
  }
  spawnDrag.changed = true
}
function finishSpawnMarkerDrag(event: PointerEvent) {
  if (!spawnDrag || event.pointerId !== spawnDrag.pointerId) return
  const drag = spawnDrag
  spawnDrag = null
  orbit.enabled = drag.orbitEnabled
  renderer.domElement.style.cursor = ''
  try { if (renderer.domElement.hasPointerCapture(event.pointerId)) renderer.domElement.releasePointerCapture(event.pointerId) } catch { /* Pointer capture may already be released. */ }
  if (!drag.changed) return
  renderSpawnFields(); changed(); setStatus(drag.mode === 'rotate' ? 'Направление точки старта изменено мышью' : 'Точка старта перемещена мышью')
}
renderer.domElement.addEventListener('pointerdown', handleWallToolPointerDown, true)
renderer.domElement.addEventListener('pointerdown', pointerSelect)
renderer.domElement.addEventListener('pointerdown', startSpawnMarkerDrag, true)
renderer.domElement.addEventListener('pointermove', moveSpawnMarker)
renderer.domElement.addEventListener('pointermove', handleWallToolPointerMove)
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && wallToolActive) { setWallToolActive(false); setStatus('Инструмент стены завершён') }
})
renderer.domElement.addEventListener('pointerup', finishSpawnMarkerDrag)
renderer.domElement.addEventListener('pointercancel', finishSpawnMarkerDrag)
renderer.domElement.addEventListener('dragover', (event) => {
  if (modelPreviewActive) return
  if (event.dataTransfer?.types.includes('application/x-archon-model')) { event.preventDefault(); if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy' }
})
renderer.domElement.addEventListener('drop', (event) => {
  if (modelPreviewActive) return
  const asset = event.dataTransfer?.getData('application/x-archon-model') as AssetBrowserItem
  if (!canPlaceAsset(asset)) return
  event.preventDefault()
  const rect = renderer.domElement.getBoundingClientRect()
  pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
  raycaster.setFromCamera(pointer, camera)
  const hit = raycaster.intersectObjects([...roots.values()], true)[0]
  let support = hit?.face ? hit.point : null
  if (hit?.face) {
    const normal = hit.face.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld)).normalize()
    if (normal.y < 0.5) support = null
  }
  const floorPoint = support ?? raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3())
  const dropPoint = floorPoint ?? orbit.target.clone()
  addAsset(asset, [dropPoint.x, support ? dropPoint.y : 0, dropPoint.z])
})
const objectContextMenu = document.createElement('div')
objectContextMenu.className = 'context-menu'
objectContextMenu.hidden = true
objectContextMenu.setAttribute('role', 'menu')
const contextAction = (label: string, action: () => void, danger = false) => {
  const button = document.createElement('button')
  button.type = 'button'; button.textContent = label; button.setAttribute('role', 'menuitem')
  if (danger) button.classList.add('danger')
  button.addEventListener('click', () => { objectContextMenu.hidden = true; action() })
  objectContextMenu.append(button)
  return button
}
const focusAction = contextAction('Сфокусировать · F', focusSelected); focusAction.dataset.requiresSelection = 'true'
const isolateAction = contextAction('Изолировать объект', toggleIsolation); isolateAction.dataset.requiresSelection = 'true'
const duplicateAction = contextAction('Дублировать · Ctrl+D', duplicateSelected); duplicateAction.dataset.requiresSelection = 'true'
const groundAction = contextAction('Поставить на пол', putSelectedObjectOnGround); groundAction.dataset.requiresSelection = 'true'
const materialAction = contextAction('Материалы объекта', () => document.querySelector<HTMLButtonElement>('.workspace-modes button:nth-child(3)')?.click()); materialAction.dataset.requiresSelection = 'true'
const contextSeparator = document.createElement('div'); contextSeparator.className = 'context-menu-separator'; contextSeparator.setAttribute('role', 'separator'); objectContextMenu.append(contextSeparator)
contextAction('Добавить ящик', () => addModel('box'))
const deleteAction = contextAction('Удалить объект', deleteSelected, true); deleteAction.dataset.requiresSelection = 'true'
document.body.append(objectContextMenu)
function showObjectContextMenu(x: number, y: number) {
  objectContextMenu.querySelectorAll<HTMLButtonElement>('[data-requires-selection="true"]').forEach((button) => { button.disabled = !selectedId })
  const selectedObject = documentState.objects.find((object) => object.id === selectedId)
  isolateAction.textContent = isolatedObjectId === selectedId ? 'Показать все объекты' : 'Изолировать объект'
  isolateAction.disabled = !selectedObject || selectedObject.editorHidden === true && isolatedObjectId !== selectedId
  groundAction.disabled = !selectedObject || selectedObject.editorLocked === true
  objectContextMenu.hidden = false
  const bounds = objectContextMenu.getBoundingClientRect()
  objectContextMenu.style.left = `${Math.max(8, Math.min(x, window.innerWidth - bounds.width - 8))}px`
  objectContextMenu.style.top = `${Math.max(8, Math.min(y, window.innerHeight - bounds.height - 8))}px`
}
renderer.domElement.addEventListener('contextmenu', (event) => {
  if (modelPreviewActive) { event.preventDefault(); return }
  event.preventDefault()
  const rect = renderer.domElement.getBoundingClientRect()
  pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
  raycaster.setFromCamera(pointer, camera)
  const hit = raycaster.intersectObjects([...roots.values()], true).find((candidate) => {
    let parent: THREE.Object3D | null = candidate.object
    while (parent && !parent.userData.levelObjectId) parent = parent.parent
    return !!parent
  })
  if (hit) {
    let parent: THREE.Object3D | null = hit.object
    while (parent && !parent.userData.levelObjectId) parent = parent.parent
    if (parent) selectObject(parent.userData.levelObjectId as string)
  }
  showObjectContextMenu(event.clientX, event.clientY)
})
document.addEventListener('pointerdown', (event) => { if (!objectContextMenu.contains(event.target as Node)) objectContextMenu.hidden = true })
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') objectContextMenu.hidden = true })
transform.addEventListener('mouseDown', () => pushUndo())
transform.addEventListener('objectChange', () => {
  const root = transform.object
  if (!root) return
  const object = documentState.objects.find((item) => item.id === root.userData.levelObjectId)
  if (!object) return
  object.position = root.position.toArray() as Vec3Tuple
  object.rotation = [root.rotation.x, root.rotation.y, root.rotation.z]
  if (object.behavior) {
    object.scale = [1, 1, 1]
    object.rotation[0] = 0; object.rotation[2] = 0
    root.rotation.x = 0; root.rotation.z = 0
  } else if (object.model === 'pointLight' || object.model === 'spotLight') {
    object.scale = [1, 1, 1]
    object.rotation[0] = 0; object.rotation[2] = 0
    root.scale.set(1, 1, 1)
    root.rotation.x = 0; root.rotation.z = 0
  } else object.scale = root.scale.toArray() as Vec3Tuple
  boxHelper.setFromObject(root)
  changed()
})
transform.addEventListener('mouseUp', () => { refreshChangedWallVisuals(); renderInspector(); updateHistoryButtons() })

const bundledLevelDocuments = import.meta.glob('../levels/editor/*.json', { eager: true, import: 'default' }) as Record<string, LevelDocument>
const bundledModelDocuments = import.meta.glob('../assets/models/editor/*.json', { eager: true, import: 'default' }) as Record<string, ModelDocument>
let bundledReadOnlyMode = false
function bundledApiFallback<T>(url: string): T | null {
  const parsed = new URL(url, window.location.href)
  const endpoint = parsed.pathname.split('/').at(-1)
  if (endpoint === 'levels') {
    const levels = Object.keys(bundledLevelDocuments).map((file) => file.split('/').at(-1)!.replace(/\.json$/, '')).sort()
    bundledReadOnlyMode = true
    return { levels } as T
  }
  if (endpoint === 'level') {
    const name = parsed.searchParams.get('name')
    const file = Object.keys(bundledLevelDocuments).find((candidate) => candidate.split('/').at(-1) === `${name}.json`)
    if (file) { bundledReadOnlyMode = true; return { document: bundledLevelDocuments[file] } as T }
  }
  if (endpoint === 'models') {
    const models = Object.keys(bundledModelDocuments).map((file) => file.split('/').at(-1)!.replace(/\.json$/, '')).sort()
    bundledReadOnlyMode = true
    return { models } as T
  }
  if (endpoint === 'model') {
    const name = parsed.searchParams.get('name')
    const file = Object.keys(bundledModelDocuments).find((candidate) => candidate.split('/').at(-1) === `${name}.json`)
    if (file) { bundledReadOnlyMode = true; return { document: bundledModelDocuments[file] } as T }
  }
  return null
}
async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const method = init?.method?.toUpperCase() ?? 'GET'
  let response: Response
  try { response = await fetch(url, init) }
  catch (error) {
    if (method === 'GET') {
      const fallback = bundledApiFallback<T>(url)
      if (fallback !== null) return fallback
    }
    if (method !== 'GET') throw new Error('Файловый API недоступен: для сохранения запустите dev/preview сервер редактора.')
    throw error
  }
  let data: (T & { error?: string }) | null = null
  try { data = await response.json() as T & { error?: string } } catch { /* Static hosts often return HTML for an unknown API path. */ }
  if (!response.ok || data === null) {
    if (method === 'GET') {
      const fallback = bundledApiFallback<T>(url)
      if (fallback !== null) return fallback
    }
    if (method !== 'GET' && bundledReadOnlyMode) throw new Error('Редактор открыл встроенные данные production-сборки. Для сохранения запустите dev/preview сервер.')
    throw new Error(data?.error ?? `HTTP ${response.status}`)
  }
  return data
}
function renderLevelOptions(selectedName = levelSelect.value) {
  const query = levelSearch.value.trim().toLocaleLowerCase()
  const matches = availableLevelNames.filter((name) => !query || name.toLocaleLowerCase().includes(query))
  const keepCurrent = selectedName && availableLevelNames.includes(selectedName) && !matches.includes(selectedName) ? [selectedName] : []
  const visible = [...keepCurrent, ...matches]
  levelSelect.replaceChildren()
  for (const level of visible) {
    const option = document.createElement('option')
    option.value = level
    option.textContent = keepCurrent.includes(level) ? `${level} · текущий` : level
    levelSelect.append(option)
  }
  levelSelect.value = selectedName && visible.includes(selectedName) ? selectedName : ''
}
async function refreshLevelList(selectName?: string) {
  const selectedName = selectName ?? levelSelect.value
  const { levels } = await api<{ levels: string[] }>('/__level-editor/api/levels')
  availableLevelNames = [...new Set(levels)].sort((left, right) => left.localeCompare(right))
  renderLevelOptions(selectedName)
  return availableLevelNames
}
async function refreshLevelsFromRepository() {
  try {
    const levels = await refreshLevelList(activeLevelName)
    if (!activeLevelName) levelSelect.value = ''
    setStatus(`Список уровней обновлён · ${levels.length} ${levels.length === 1 ? 'уровень' : 'уровней'}`)
  } catch (error) { setStatus(error instanceof Error ? error.message : 'Не удалось обновить список уровней', true) }
}
async function refreshModelList(selectName?: string) {
  const { models } = await api<{ models: string[] }>('/__level-editor/api/models')
  modelAssemblyCache.clear()
  const documents = await Promise.all(models.map(async (name) => {
    try {
      const { document: model } = await api<{ document: ModelDocument }>(`/__level-editor/api/model?name=${encodeURIComponent(name)}`)
      return isModelDocument(model) ? [name, model] as const : null
    } catch { return null }
  }))
  for (const entry of documents) if (entry) modelAssemblyCache.set(entry[0], entry[1])
  assetOptions = [...modelOptions, ...GAME_MODEL_PREVIEWS.map((asset) => asset.id), ...[...modelAssemblyCache.keys()].map((name) => `assembly:${name}`)]
  const select = document.querySelector<HTMLSelectElement>('#saved-models')!
  select.replaceChildren()
  const empty = document.createElement('option'); empty.value = ''; empty.textContent = 'Мои модели…'; select.append(empty)
  for (const model of models) { const option = document.createElement('option'); option.value = model; option.textContent = model; select.append(option) }
  if (selectName && models.includes(selectName)) select.value = selectName
  renderAssetBrowser()
}
async function loadModelAssembly(name = document.querySelector<HTMLSelectElement>('#saved-models')!.value) {
  if (!name) { setStatus('Выберите сохранённую модель', true); return }
  try {
    const { document: loaded } = await api<{ document: ModelDocument }>(`/__level-editor/api/model?name=${encodeURIComponent(name)}`)
    if (!isModelDocument(loaded)) throw new Error('Некорректный формат модели')
    startModelAuthoring(loaded.name, loaded)
  } catch (error) { setStatus(error instanceof Error ? error.message : 'Ошибка загрузки модели', true) }
}
async function saveModelAssembly(): Promise<boolean> {
  if (!modelAuthoringActive) return false
  const name = document.querySelector<HTMLInputElement>('#model-assembly-name')!.value.trim()
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(name)) { setStatus('Имя модели: латиница, цифры, _ или -', true); return false }
  const model: ModelDocument = { version: 1, name, parts: documentState.objects, ...(documentState.materials ? { materials: documentState.materials } : {}), ...(modelAuthoringSourceId ? { source: modelAuthoringSourceId } : {}) }
  if (!isModelDocument(model)) { setStatus('Добавьте допустимые детали; модель не прошла проверку схемы', true); return false }
  modelAuthoringName = name
  documentState.name = name
  try {
    const result = await api<{ saved: string; path: string; backup?: string }>('/__level-editor/api/save-model', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, document: model }) })
    dirty = false
    modelSourceStoredRevision = modelAuthoringSourceId?.revision ?? modelSourceStoredRevision
    modelSourceRenamedAnchors = []
    const savedAssembly = JSON.parse(JSON.stringify(model)) as ModelDocument
    const linkedLevel = modelAuthoringSnapshot?.document
    let updatedInstances = 0
    if (linkedLevel) for (const instance of linkedLevel.objects) {
      if (instance.assembly?.name !== modelAuthoringOriginalName) continue
      instance.assembly = JSON.parse(JSON.stringify(savedAssembly)) as ModelDocument
      const oldRoot = modelAuthoringSnapshot!.roots.get(instance.id)
      if (oldRoot) { disposeTree(oldRoot); modelAuthoringSnapshot!.roots.set(instance.id, createVisual(instance)) }
      updatedInstances++
    }
    if (updatedInstances && modelAuthoringSnapshot) modelAuthoringSnapshot.dirty = true
    modelAuthoringOriginalName = name
    document.querySelector<HTMLElement>('#model-preview-name')!.textContent = `Редактор модели · ${name}`
    selectedAsset = `assembly:${name}`
    await refreshModelList(name)
    renderSourcePatchReview()
    setStatus(`Модель сохранена · ${result.path}${result.backup ? ` · предыдущая версия: ${result.backup}` : ''}`)
    scheduleEditorRecoverySave()
    return true
  } catch (error) { setStatus(error instanceof Error ? error.message : 'Ошибка сохранения модели', true); return false }
}
async function loadLevel(name = levelSelect.value) {
  if (modelAuthoringActive) { window.dispatchEvent(new CustomEvent('archon-close-model-authoring')); if (modelAuthoringActive) return }
  if (modelPreviewActive) window.dispatchEvent(new CustomEvent('archon-close-model-preview'))
  if (!name) { setStatus('Выберите уровень для загрузки', true); levelSelect.value = activeLevelName; return }
  if (dirty && !window.confirm('Есть несохранённые изменения. Загрузить другой уровень без сохранения?')) {
    levelSelect.value = activeLevelName
    setStatus('Загрузка отменена · несохранённые изменения сохранены в редакторе')
    return
  }
  const requestId = ++levelLoadRequest
  try {
    const { document: loaded } = await api<{ document: LevelDocument }>(`/__level-editor/api/level?name=${encodeURIComponent(name)}`)
    if (requestId !== levelLoadRequest) return
    if (!isLevelDocument(loaded)) throw new Error('Некорректный формат уровня')
    documentState = loaded; activeLevelName = name; levelName.value = name; dirty = false; selectedId = null; isolatedObjectId = null; history.clear(); idCounter = 1
    rebuildSceneObjects(); updateHistoryButtons(); renderQuestEditor(); renderEnvironmentEditor(); renderStartStateEditor(); renderAudioEditor(); renderMaterialEditor(); frameLevel(); setStatus(`Загружен · levels/editor/${name}.json`); scheduleEditorRecoverySave()
  } catch (error) {
    if (requestId !== levelLoadRequest) return
    levelSelect.value = activeLevelName
    setStatus(error instanceof Error ? error.message : 'Ошибка загрузки', true)
  }
}
function restoreEditorView(view: { selectedId: string | null; selectedQuestId: string | null; selectedMaterialId: string | null; isolatedObjectId: string | null; activeTool: 'translate' | 'rotate' | 'scale'; cameraPosition: Vec3Tuple; cameraTarget: Vec3Tuple }, historySnapshot: EditorHistorySnapshot<LevelDocument>) {
  selectedId = view.selectedId; selectedQuestId = view.selectedQuestId; selectedMaterialId = view.selectedMaterialId; isolatedObjectId = view.isolatedObjectId
  activeTool = view.activeTool
  history.restore(historySnapshot)
  updateHistoryButtons()
  camera.position.fromArray(view.cameraPosition); orbit.target.fromArray(view.cameraTarget); orbit.update()
  rebuildSceneObjects()
  setToolMode(view.activeTool)
  selectObject(view.selectedId)
  renderQuestEditor(); renderEnvironmentEditor(); renderStartStateEditor(); renderAudioEditor(); renderMaterialEditor(); renderBlueprintGraph()
}
async function restoreEditorRecovery(snapshot: EditorRecoverySnapshot) {
  recoveryRestoring = true
  try {
    if (snapshot.activeLevelName && snapshot.activeLevelName !== activeLevelName && [...levelSelect.options].some((option) => option.value === snapshot.activeLevelName)) {
      await loadLevel(snapshot.activeLevelName)
    }
    activeLevelName = snapshot.activeLevelName
    if (snapshot.mode === 'model') {
      documentState = copyDocument(snapshot.levelDocument)
      levelName.value = snapshot.levelWorkingName
      dirty = snapshot.levelDirty
      restoreEditorView(snapshot.levelView, snapshot.levelHistory)
      const model: ModelDocument = {
        version: 1, name: snapshot.workingName, parts: snapshot.document.objects,
        ...(snapshot.document.materials ? { materials: snapshot.document.materials } : {}),
        ...(snapshot.modelSource ? { source: snapshot.modelSource } : {}),
      }
      if (!isModelDocument(model)) throw new Error('Черновик модели не прошёл проверку схемы')
      await startModelAuthoring(snapshot.workingName, model)
      if (!modelAuthoringActive) throw new Error('Не удалось восстановить режим редактирования модели')
      documentState = copyDocument(snapshot.document); levelName.value = snapshot.workingName; dirty = snapshot.dirty
      selectedId = snapshot.selectedId; selectedQuestId = snapshot.selectedQuestId; selectedMaterialId = snapshot.selectedMaterialId; isolatedObjectId = snapshot.isolatedObjectId
      history.restore(snapshot.history); updateHistoryButtons(); rebuildSceneObjects(); selectObject(snapshot.selectedId)
    } else {
      documentState = copyDocument(snapshot.document); levelName.value = snapshot.workingName; dirty = snapshot.dirty
      restoreEditorView({
        selectedId: snapshot.selectedId, selectedQuestId: snapshot.selectedQuestId, selectedMaterialId: snapshot.selectedMaterialId,
        isolatedObjectId: snapshot.isolatedObjectId, activeTool: snapshot.activeTool,
        cameraPosition: snapshot.cameraPosition, cameraTarget: snapshot.cameraTarget,
      }, snapshot.history)
    }
    selectedAsset = snapshot.selectedAsset as AssetBrowserItem
    assetSearch.value = snapshot.assetSearch
    assetCategory.value = [...assetCategory.options].some((option) => option.value === snapshot.assetCategory) ? snapshot.assetCategory : 'all'
    snapToggle.checked = snapshot.snapEnabled
    translationSnapStep.value = [...translationSnapStep.options].some((option) => option.value === snapshot.translationSnapStep) ? snapshot.translationSnapStep : translationSnapStep.options[0]?.value ?? '0.25'
    rotationSnapStep.value = [...rotationSnapStep.options].some((option) => option.value === snapshot.rotationSnapStep) ? snapshot.rotationSnapStep : rotationSnapStep.options[0]?.value ?? '15'
    transformSpace = snapshot.transformSpace; applyTransformSpace(); applySnap(); renderAssetBrowser(); updateEditorStatus()
    window.dispatchEvent(new CustomEvent('archon-restore-workspace', { detail: snapshot.workspaceMode }))
    setStatus(`Восстановлено · ${snapshot.mode === 'model' ? `модель ${snapshot.workingName}` : `уровень ${snapshot.workingName}`}${snapshot.dirty || snapshot.levelDirty ? ' · есть несохранённые изменения' : ''}`)
  } finally { recoveryRestoring = false }
}
async function restorePreviousVersion() {
  const restoringModel = modelAuthoringActive
  const name = restoringModel ? modelAuthoringOriginalName : activeLevelName
  if (!name) { setStatus('Нет сохранённого документа для восстановления', true); return }
  const kind = restoringModel ? 'составную модель' : 'уровень'
  if (!window.confirm(`Восстановить предыдущую сохранённую версию: ${kind} «${name}»? Текущая версия станет новой резервной копией, несохранённые изменения будут отброшены.`)) return
  const endpoint = restoringModel ? 'restore-model-backup' : 'restore-level-backup'
  try {
    const result = await api<{ restored: string; path: string }>(`/__level-editor/api/${endpoint}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }),
    })
    if (restoringModel) closeModelAuthoring(true)
    else {
      if (modelPreviewActive) window.dispatchEvent(new CustomEvent('archon-close-model-preview'))
      dirty = false
    }
    setStatus(`Резервная копия восстановлена · ${result.path}`)
    if (restoringModel) await loadModelAssembly(name)
    else { levelSelect.value = name; await loadLevel(name) }
  } catch (error) { setStatus(error instanceof Error ? error.message : 'Не удалось восстановить резервную копию', true) }
}

async function renameLevel(): Promise<boolean> {
  if (modelAuthoringActive) { setStatus('Вернитесь к уровню, чтобы переименовать его', true); return false }
  if (modelPreviewActive) window.dispatchEvent(new CustomEvent('archon-close-model-preview'))
  const oldName = activeLevelName
  const newName = levelName.value.trim()
  if (!oldName) { setStatus('Сначала сохраните новый уровень, затем его можно будет переименовать', true); return false }
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(newName)) { setStatus('Имя файла: латиница, цифры, _ или -', true); return false }
  if (newName === oldName) { setStatus('Введите новое имя в поле уровня перед переименованием', true); return false }
  if (!window.confirm(`Переименовать уровень «${oldName}» в «${newName}»? Существующий уровень с таким именем не будет перезаписан.`)) return false
  if (dirty) {
    if (!window.confirm(`Есть несохранённые изменения. Сначала сохранить их в «${oldName}» и затем переименовать?`)) return false
    levelName.value = oldName
    const saved = await saveLevel()
    levelName.value = newName
    if (!saved) return false
  }
  const renamed = copyDocument(documentState)
  renamed.name = newName
  try {
    const result = await api<{ renamed: string; path: string; backup?: string; warning?: string }>('/__level-editor/api/rename-level', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ oldName, newName, document: renamed }),
    })
    documentState = renamed
    levelName.value = newName
    activeLevelName = newName
    dirty = false
    history.clear(); updateHistoryButtons()
    let listWarning = ''
    try { await refreshLevelList(newName) } catch { listWarning = ' · имя в списке обновится после перезагрузки редактора' }
    setStatus(`Уровень переименован · ${result.path}${result.backup ? ` · резервная копия: ${result.backup}` : ''}${result.warning ? ` · старый файл не удалось полностью убрать: ${result.warning}` : ''}${listWarning}`)
    scheduleEditorRecoverySave()
    return true
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Не удалось переименовать уровень'
    setStatus(message === 'Level already exists' ? 'Уровень с таким именем уже существует; исходный файл не изменён.' : message, true)
    return false
  }
}

async function duplicateLevel(): Promise<boolean> {
  if (modelAuthoringActive) { setStatus('Вернитесь к уровню, чтобы создать его копию', true); return false }
  if (modelPreviewActive) window.dispatchEvent(new CustomEvent('archon-close-model-preview'))
  const requestedBase = levelName.value.trim()
  const baseName = /^[a-zA-Z0-9_-]{1,64}$/.test(requestedBase) ? requestedBase : /^[a-zA-Z0-9_-]{1,64}$/.test(documentState.name) ? documentState.name : 'level'
  try {
    const { levels } = await api<{ levels: string[] }>('/__level-editor/api/levels')
    const existing = new Set(levels)
    let name = ''
    for (let index = 1; index < 1000; index++) {
      const suffix = index === 1 ? '-copy' : `-copy-${index}`
      const candidate = `${baseName.slice(0, 64 - suffix.length)}${suffix}`
      if (!existing.has(candidate)) { name = candidate; break }
    }
    if (!name) throw new Error('Не удалось подобрать свободное имя копии')
    const duplicate = copyDocument(documentState)
    duplicate.name = name
    let result: { created: string; path: string }
    try {
      result = await api<{ created: string; path: string }>('/__level-editor/api/duplicate-level', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, document: duplicate }),
      })
    } catch (error) {
      if (!(error instanceof Error) || error.message !== 'Level already exists') throw error
      throw new Error('Уровень с таким именем уже создан в другом окне. Обновите список и повторите копирование.')
    }
    documentState = duplicate
    levelName.value = name
    activeLevelName = name
    dirty = false
    history.clear()
    updateHistoryButtons()
    await refreshLevelList(name)
    setStatus(`Копия текущего состояния сохранена · ${result.path}`)
    scheduleEditorRecoverySave()
    return true
  } catch (error) {
    setStatus(error instanceof Error ? error.message : 'Не удалось создать копию уровня', true)
    return false
  }
}

async function saveLevel(): Promise<boolean> {
  if (modelAuthoringActive) return saveModelAssembly()
  const name = levelName.value.trim()
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(name)) { setStatus('Имя файла: латиница, цифры, _ или -', true); return false }
  documentState.name = name
  const creatingNewFile = name !== activeLevelName
  try {
    if (creatingNewFile) {
      const result = await api<{ created: string; path: string }>('/__level-editor/api/duplicate-level', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, document: documentState }) })
      dirty = false; activeLevelName = name
      setStatus(`Создан новый уровень · ${result.path} · исходный файл не изменён`)
    } else {
      const result = await api<{ saved: string; path: string; backup?: string }>('/__level-editor/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, document: documentState }) })
      dirty = false; activeLevelName = name
      setStatus(`Сохранено в ${result.path}${result.backup ? ` · предыдущая версия: ${result.backup}` : ''}`)
    }
    await refreshLevelList(name); scheduleEditorRecoverySave(); return true
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Ошибка сохранения'
    setStatus(message === 'Level already exists' ? 'Файл с таким именем уже существует. Выберите другое имя; исходный уровень не изменён.' : message, true)
    return false
  }
}
function collectPlaytestWarnings(): string[] {
  const warnings: string[] = []
  const hasSpawnSupport = documentState.objects.some((object) => {
    if (object.behavior || object.collider === false || object.model === 'pointLight' || object.model === 'spotLight') return false
    const root = roots.get(object.id)
    if (!root) return false
    const bounds = new THREE.Box3().setFromObject(root)
    if (bounds.isEmpty()) return false
    return boundsSupportSpawn({
      min: [bounds.min.x, bounds.min.y, bounds.min.z],
      max: [bounds.max.x, bounds.max.y, bounds.max.z],
    }, documentState.spawn)
  })
  if (!hasSpawnSupport) warnings.push('Под точкой старта нет пола/коллизии. Добавьте «Добавить → Платформа пола 20 × 20», иначе персонаж может упасть.')
  const unconnected = documentState.objects.filter((object) => object.behavior?.kind === 'trigger' && object.behavior.graph && !hasReachableBlueprintAction(object.behavior.graph))
  if (unconnected.length) warnings.push(`${unconnected.length} Blueprint-триггер(а) не ведут ни к одному действию. Соедините узел события с узлом Action.`)
  return warnings
}

addSelectedAssetButton.addEventListener('click', () => { if (!addModelButton.disabled) addModelButton.click() })
deleteSelectedObjectButton.addEventListener('click', deleteSelected)
document.querySelector<HTMLButtonElement>('#focus-selected')!.addEventListener('click', focusSelected)
document.querySelector<HTMLButtonElement>('#frame-level')!.addEventListener('click', frameLevel)
document.querySelector<HTMLButtonElement>('#new-level')!.addEventListener('click', () => {
  if (modelAuthoringActive) { window.dispatchEvent(new CustomEvent('archon-close-model-authoring')); if (modelAuthoringActive) return }
  if (modelPreviewActive) window.dispatchEvent(new CustomEvent('archon-close-model-preview'))
  if (dirty && !window.confirm('Есть несохранённые изменения. Создать новый пустой уровень?')) return
  pushUndo(); documentState = { version: 1, name: 'new-level', spawn: [0, 0, 0], objects: [] }; activeLevelName = ''; levelSelect.value = ''; levelName.value = 'new-level'; selectedId = null; isolatedObjectId = null; selectedQuestId = null; dirty = true
  rebuildSceneObjects(); updateHistoryButtons(); renderQuestEditor(); renderEnvironmentEditor(); renderStartStateEditor(); renderAudioEditor(); renderMaterialEditor(); setStatus('Новый уровень — сохраните его в репозиторий'); scheduleEditorRecoverySave()
})
document.querySelector<HTMLButtonElement>('#add-model')!.addEventListener('click', () => addAsset(selectedAsset))
document.querySelector<HTMLButtonElement>('#spawn-from-selected')!.addEventListener('click', () => {
  const selected = selectedId ? roots.get(selectedId) : null
  if (!selected) { setStatus('Сначала выберите модель', true); return }
  pushUndo(); const bounds = new THREE.Box3().setFromObject(selected); const center = bounds.getCenter(new THREE.Vector3())
  documentState.spawn = [center.x, bounds.max.y + 0.08, center.z]; renderSpawnFields(); changed()
})
document.querySelector<HTMLButtonElement>('#save')!.addEventListener('click', () => void saveLevel())
document.querySelector<HTMLButtonElement>('#playtest')!.addEventListener('click', async () => {
  if (modelAuthoringActive) { setStatus('Вернитесь к уровню для запуска playtest', true); return }
  const warnings = collectPlaytestWarnings()
  if (warnings.length && !window.confirm(`Перед запуском проверьте уровень:\n\n${warnings.map((warning) => `• ${warning}`).join('\n')}\n\nЗапустить всё равно?`)) {
    setStatus('Playtest отменён · исправьте предупреждения или запустите снова')
    return
  }
  if (modelPreviewActive) window.dispatchEvent(new CustomEvent('archon-close-model-preview'))
  if (!await saveLevel()) return
  const mode = document.querySelector<HTMLDivElement>('#game-mode')!
  const frame = document.querySelector<HTMLIFrameElement>('#game-preview')!
  frame.src = `/?levelPreview=${encodeURIComponent(levelName.value.trim())}`
  const overlay = document.querySelector<HTMLDivElement>('#game-loading')!
  overlay.classList.remove('is-leaving')
  overlay.hidden = false
  const progress = overlay.querySelector<HTMLDivElement>('#game-loading-progress')!
  progress.style.width = '4%'
  overlay.querySelector<HTMLDivElement>('#game-loading-percent')!.textContent = '04%'
  overlay.querySelector<HTMLDivElement>('#game-loading-label')!.textContent = 'Подготовка игрового уровня…'
  mode.hidden = false
  document.body.classList.add('editor-playing')
  const onMessage = (event: MessageEvent) => {
    if (event.origin !== window.location.origin || event.data?.channel !== 'archon-loading') return
    const value = Math.max(0, Math.min(100, Math.round(Number(event.data.progress) || 0)))
    progress.style.width = `${value}%`
    overlay.querySelector<HTMLDivElement>('#game-loading-percent')!.textContent = `${String(value).padStart(2, '0')}%`
    overlay.querySelector<HTMLDivElement>('#game-loading-label')!.textContent = String(event.data.label || 'Загрузка игры')
    if (event.data.complete) {
      overlay.classList.add('is-leaving')
      window.setTimeout(() => { overlay.hidden = true; overlay.classList.remove('is-leaving') }, 320)
      window.removeEventListener('message', onMessage)
    }
  }
  window.addEventListener('message', onMessage)
})
document.querySelector<HTMLButtonElement>('#exit-playtest')!.addEventListener('click', () => {
  const mode = document.querySelector<HTMLDivElement>('#game-mode')!
  const frame = document.querySelector<HTMLIFrameElement>('#game-preview')!
  mode.hidden = true
  frame.src = 'about:blank'
  document.body.classList.remove('editor-playing')
})
function exitWorkbench() {
  void persistEditorRecoveryNow().finally(() => {
    if (window.parent !== window) window.parent.postMessage({ channel: 'archon-editor-exit' }, window.location.origin)
    else window.location.assign('/')
  })
}
document.querySelector<HTMLButtonElement>('#load')!.addEventListener('click', () => void loadLevel())
document.querySelector<HTMLButtonElement>('#undo')!.addEventListener('click', undo)
document.querySelector<HTMLButtonElement>('#redo')!.addEventListener('click', redo)
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-command]')) button.addEventListener('click', () => {
  if (modelPreviewActive) window.dispatchEvent(new CustomEvent('archon-close-model-preview'))
  const command = button.dataset.command
  if (wallToolActive && command !== 'draw-wall') setWallToolActive(false)
  if (modelAuthoringActive && (command === 'add-floor' || command === 'draw-wall' || command === 'add-trigger')) { setStatus('Вернитесь к уровню для добавления пола или логики', true); return }
  if (command === 'undo') undo()
  else if (command === 'redo') redo()
  else if (command === 'duplicate') duplicateSelected()
  else if (command === 'delete') deleteSelected()
  else if (command === 'focus') focusSelected()
  else if (command === 'frame') frameLevel()
  else if (command === 'save') void saveLevel()
  else if (command === 'duplicate-level') void duplicateLevel()
  else if (command === 'rename-level') void renameLevel()
  else if (command === 'restore-backup') void restorePreviousVersion()
  else if (command === 'playtest') document.querySelector<HTMLButtonElement>('#playtest')!.click()
  else if (command === 'add-floor') addFloorPlatform()
  else if (command === 'draw-wall') setWallToolActive(!wallToolActive)
  else if (command === 'add-trigger') { createProximityTrigger(); window.dispatchEvent(new CustomEvent('archon-editor-mode', { detail: 'logic' })) }
  else if (command === 'exit-editor') exitWorkbench()
  else if (command === 'reset-layout') window.dispatchEvent(new CustomEvent('archon-reset-workspace'))
  for (const menu of document.querySelectorAll<HTMLDetailsElement>('.menu-dropdown')) menu.open = false
})
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-add-model]')) button.addEventListener('click', () => {
  if (wallToolActive) setWallToolActive(false)
  if (modelPreviewActive) window.dispatchEvent(new CustomEvent('archon-close-model-preview'))
  const model = button.dataset.addModel as EditorModel
  modelPicker.value = model
  addModel(model)
  for (const menu of document.querySelectorAll<HTMLDetailsElement>('.menu-dropdown')) menu.open = false
})
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-show-panel]')) button.addEventListener('click', () => {
  const panel = document.getElementById(button.dataset.showPanel ?? '')
  if (panel?.hidden) document.querySelector<HTMLButtonElement>(`[data-panel-toggle="${panel.id}"]`)?.click()
  for (const menu of document.querySelectorAll<HTMLDetailsElement>('.menu-dropdown')) menu.open = false
})
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-tool-mode]')) button.addEventListener('click', () => {
  const mode = button.dataset.toolMode
  if (mode === 'translate' || mode === 'rotate' || mode === 'scale') setToolMode(mode)
  for (const menu of document.querySelectorAll<HTMLDetailsElement>('.menu-dropdown')) menu.open = false
})
document.querySelector<HTMLButtonElement>('#exit-workbench')!.addEventListener('click', exitWorkbench)
levelSelect.addEventListener('change', () => { void loadLevel(levelSelect.value) })
levelSearch.addEventListener('input', () => renderLevelOptions(levelSelect.value))
refreshLevelsButton.addEventListener('click', () => { void refreshLevelsFromRepository() })
levelName.addEventListener('input', scheduleEditorRecoverySave)
assetSearch.addEventListener('input', scheduleEditorRecoverySave)
assetCategory.addEventListener('change', scheduleEditorRecoverySave)
window.addEventListener('archon-editor-mode', scheduleEditorRecoverySave)
document.addEventListener('click', (event) => {
  if ((event.target as HTMLElement).closest('#quest-editor, #material-editor, #blueprint-editor')) scheduleEditorRecoverySave()
})
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') scheduleEditorRecoverySave() })
document.addEventListener('keydown', (event) => {
  if (modelPreviewActive) {
    if (event.key === 'Escape') window.dispatchEvent(new CustomEvent('archon-close-model-preview'))
    return
  }
  const target = event.target
  const typing = target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement
  const key = event.key.toLowerCase()
  if ((event.ctrlKey || event.metaKey) && key === 'n') { event.preventDefault(); document.querySelector<HTMLButtonElement>('#new-level')!.click(); return }
  if ((event.ctrlKey || event.metaKey) && key === 's') { event.preventDefault(); void saveLevel(); return }
  if (typing) return
  if ((event.ctrlKey || event.metaKey) && key === 'd') { event.preventDefault(); duplicateSelected() }
  else if (event.key === 'F2' && selectedId) { event.preventDefault(); const name = document.querySelector<HTMLInputElement>('#inspector-object-name'); name?.focus(); name?.select() }
  else if (event.key === 'Delete' || event.key === 'Backspace') deleteSelected()
  else if (key === 'w') setToolMode('translate')
  else if (key === 'e') setToolMode('rotate')
  else if (key === 'r') setToolMode('scale')
  else if (key === 'f') focusSelected()
  else if (event.key === 'Home') { event.preventDefault(); frameLevel() }
  else if ((event.ctrlKey || event.metaKey) && key === 'z') { event.preventDefault(); event.shiftKey ? redo() : undo() }
})

setupLevelEditorDocking(document.querySelector<HTMLElement>('.workspace')!, viewport)
function resize() {
  const width = Math.max(1, viewport.clientWidth), height = Math.max(1, viewport.clientHeight)
  renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix()
}
new ResizeObserver(resize).observe(viewport)
window.addEventListener('resize', resize)
resize()
function animate() {
  requestAnimationFrame(animate)
  orbit.update()
  if (boxHelper.visible && transform.object) boxHelper.setFromObject(transform.object)
  if (!document.body.classList.contains('editor-playing')) renderer.render(scene, camera)
}
animate()

void (async () => {
  let recovery: EditorRecoverySnapshot | null = null
  try { recovery = await editorRecoveryStore.load() }
  catch (error) { recoveryReadError = error instanceof Error ? error.message : 'Черновик не удалось прочитать'; console.error('Editor recovery could not be loaded', error) }
  try {
    const preferredLevel = recovery?.activeLevelName || 'starter-bunker'
    await refreshLevelList(preferredLevel)
    await refreshModelList().catch((error) => console.warn('Model library is unavailable', error))
    if (levelSelect.options.length) {
      const preferredOption = [...levelSelect.options].find((option) => option.value === preferredLevel)
      await loadLevel(preferredOption?.value ?? levelSelect.value)
    } else if (!recovery) { setStatus('Уровни не найдены. Создайте новый уровень и сохраните его через файловый API.', true) }
    if (recovery) {
      await restoreEditorRecovery(recovery)
      setRecoveryIndicator('saved', 'Рабочее состояние восстановлено')
    } else if (recoveryReadError) {
      setRecoveryIndicator('error', `Черновик сохранён, но не читается: ${recoveryReadError}`)
      setStatus('Не удалось восстановить черновик. Исходные данные не перезаписаны.', true)
    } else {
      setRecoveryIndicator('saved', 'Автовосстановление готово')
      if (bundledReadOnlyMode) setStatus(`Загружен · ${activeLevelName || levelSelect.value} · production-сборка (только чтение)`)
    }
  } catch (error) {
    setStatus(error instanceof Error ? `Ошибка восстановления: ${error.message}` : 'Не удалось восстановить редактор', true)
    setRecoveryIndicator('error', 'Восстановление не завершено; черновик сохранён')
    console.error(error)
  } finally {
    recoveryReady = true
    if (!recoveryReadError) void persistEditorRecoveryNow()
    document.body.dataset.editorReady = 'true'
  }
})()

const startEditorLoading = () => {
  const loading = document.querySelector<HTMLDivElement>('#editor-loading')
  const label = document.querySelector<HTMLDivElement>('#editor-loading-label')
  const bar = document.querySelector<HTMLDivElement>('#editor-loading-progress')
  const percent = document.querySelector<HTMLDivElement>('#editor-loading-percent')
  if (!loading || !label || !bar || !percent) return
  const start = performance.now()
  let value = 4
  const pulse = window.setInterval(() => {
    if (document.body.dataset.editorReady === 'true') return
    value = Math.min(88, value + Math.max(1, Math.round((88 - value) * 0.08)))
    bar.style.width = `${value}%`
    percent.textContent = `${String(value).padStart(2, '0')}%`
    label.textContent = value < 35 ? 'Загрузка инструментов сцены…' : value < 68 ? 'Сборка рабочей среды…' : 'Подготовка редактора…'
  }, 100)
  const ready = window.setInterval(() => {
    if (document.body.dataset.editorReady !== 'true') return
    window.clearInterval(pulse)
    window.clearInterval(ready)
    label.textContent = 'Рабочая среда готова'
    bar.style.width = '100%'
    percent.textContent = '100%'
    window.setTimeout(() => {
      loading.classList.add('is-leaving')
      window.setTimeout(() => { loading.hidden = true }, 350)
    }, Math.max(0, 650 - (performance.now() - start)))
  }, 80)
}
if (document.readyState === 'complete') startEditorLoading()
else window.addEventListener('load', startEditorLoading, { once: true })
