import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import type { KitKind } from '../src/engine/kit-contract'
import { createLevelObjectVisual } from '../src/engine/level-editor/build-level'
import { isLevelDocument, PRIMITIVE_MODELS } from '../src/engine/level-editor/document'
import type { EditorModel, LevelDocument, LevelObject, Vec3Tuple } from '../src/engine/level-editor/document'

const KIT_MODELS: KitKind[] = [
  'workbench', 'partsBin', 'cableTray', 'flue', 'bench', 'civicBench', 'pallet', 'supplyStack',
  'medicalCabinet', 'medicalBed', 'sink', 'radiator', 'utilityBox', 'wallVent', 'bulkhead', 'window',
  'streetLamp', 'planter', 'bin', 'marketStall', 'waitingCanopy', 'tree', 'poplar', 'downpipe', 'drainChannel', 'roadsideRubble',
  'sign-workshop', 'sign-clinic', 'sign-admin', 'sign-market', 'sign-bar', 'sign-gate', 'sign-residential',
]
const MODEL_LABELS: Record<string, string> = {
  box: 'Коробка', cylinder: 'Цилиндр', sphere: 'Сфера', workbench: 'Верстак', partsBin: 'Ящик деталей',
  cableTray: 'Кабельный лоток', flue: 'Воздуховод', bench: 'Скамья', civicBench: 'Скамья убежища',
  pallet: 'Поддон', supplyStack: 'Ящики пайков', medicalCabinet: 'Медшкаф', medicalBed: 'Медкровать',
  sink: 'Раковина', radiator: 'Радиатор', utilityBox: 'Электрощит', wallVent: 'Вентрешётка',
  bulkhead: 'Переборка', window: 'Окно', streetLamp: 'Фонарь', planter: 'Кашпо', bin: 'Контейнер',
  marketStall: 'Прилавок', waitingCanopy: 'Навес', tree: 'Дерево', poplar: 'Тополь', downpipe: 'Водосток',
  drainChannel: 'Дренажный канал', roadsideRubble: 'Обломки', 'sign-workshop': 'Табличка мастерской',
  'sign-clinic': 'Табличка клиники', 'sign-admin': 'Табличка администрации', 'sign-market': 'Табличка рынка',
  'sign-bar': 'Табличка бара', 'sign-gate': 'Табличка ворот', 'sign-residential': 'Табличка жилого дома',
}
const modelPicker = document.querySelector<HTMLSelectElement>('#model-picker')!
const listElement = document.querySelector<HTMLDivElement>('#object-list')!
const inspectorElement = document.querySelector<HTMLDivElement>('#inspector-content')!
const levelSelect = document.querySelector<HTMLSelectElement>('#levels')!
const levelName = document.querySelector<HTMLInputElement>('#level-name')!
const saveState = document.querySelector<HTMLSpanElement>('#save-state')!
const viewport = document.querySelector<HTMLDivElement>('#viewport')!
const spawnFields = document.querySelector<HTMLDivElement>('#spawn-fields')!

const scene = new THREE.Scene()
scene.background = new THREE.Color('#252b29')
scene.fog = new THREE.Fog('#252b29', 35, 120)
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
const orbit = new OrbitControls(camera, renderer.domElement)
orbit.target.set(0, 1, 0)
orbit.enableDamping = true
orbit.dampingFactor = 0.08
const transform = new TransformControls(camera, renderer.domElement)
transform.setSize(0.8)
const snapToggle = document.querySelector<HTMLInputElement>('#snap-toggle')!
const applySnap = () => {
  transform.setTranslationSnap(snapToggle.checked ? 0.25 : null)
  transform.setRotationSnap(snapToggle.checked ? Math.PI / 12 : null)
  transform.setScaleSnap(snapToggle.checked ? 0.1 : null)
}
snapToggle.addEventListener('change', applySnap)
applySnap()
scene.add(transform.getHelper())
transform.addEventListener('dragging-changed', (event) => { orbit.enabled = !event.value })
const grid = new THREE.GridHelper(100, 100, '#8e9165', '#424d47')
;(grid.material as THREE.Material).transparent = true
;(grid.material as THREE.Material).opacity = 0.38
scene.add(grid)
const axes = new THREE.AxesHelper(1.2)
scene.add(axes)
scene.add(new THREE.HemisphereLight('#e4e8dc', '#48524d', 2.0))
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
scene.add(ground)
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
spawnArrow.position.y = 0.22
spawnMarker.add(spawnRing, spawnArrow)
scene.add(spawnMarker)

let documentState: LevelDocument = { version: 1, name: 'starter-bunker', spawn: [0, 0, 0], objects: [] }
let selectedId: string | null = null
let dirty = false
let idCounter = 1
const roots = new Map<string, THREE.Group>()
const undoStack: LevelDocument[] = []
const redoStack: LevelDocument[] = []

const modelOptions: EditorModel[] = [...PRIMITIVE_MODELS, ...KIT_MODELS]
for (const model of modelOptions) {
  const option = document.createElement('option')
  option.value = model
  option.textContent = MODEL_LABELS[model] ?? model
  modelPicker.append(option)
}

function setStatus(message: string, error = false) {
  saveState.textContent = message
  saveState.style.color = error ? '#e49a83' : '#a5b7a4'
}
function copyDocument(doc = documentState): LevelDocument { return JSON.parse(JSON.stringify(doc)) as LevelDocument }
function changed() { dirty = true; setStatus('Есть несохранённые изменения') }
function pushUndo() {
  undoStack.push(copyDocument())
  if (undoStack.length > 60) undoStack.shift()
  redoStack.length = 0
  updateHistoryButtons()
}
function updateHistoryButtons() {
  ;(document.querySelector<HTMLButtonElement>('#undo')!).disabled = undoStack.length === 0
  ;(document.querySelector<HTMLButtonElement>('#redo')!).disabled = redoStack.length === 0
}
function updateSpawnMarker() { spawnMarker.position.set(documentState.spawn[0], documentState.spawn[1] + 0.08, documentState.spawn[2]) }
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
  updateSpawnMarker()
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
  const size: Vec3Tuple = model === 'box' ? [2, 1, 0.25] : model === 'cylinder' ? [0.65, 1.3, 0.65] : [1, 1, 1]
  return {
    id: uniqueId(), name: `${MODEL_LABELS[model] ?? model} ${index}`, model,
    position: [0, 0.7, 0], rotation: [0, 0, 0], scale: size,
    ...(PRIMITIVE_MODELS.includes(model as typeof PRIMITIVE_MODELS[number]) ? { color: primitiveColor(model) } : {}),
  }
}
function createVisual(object: LevelObject) {
  return createLevelObjectVisual(object)
}
function applyTransform(root: THREE.Object3D, object: LevelObject) {
  root.position.set(...object.position)
  root.rotation.set(...object.rotation)
  root.scale.set(...object.scale)
}
function disposeTree(object: THREE.Object3D) {
  object.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return
    if (node.geometry.userData.ownedAssemblyGeometry) node.geometry.dispose()
    if (Array.isArray(node.material)) node.material.forEach((material) => material.dispose())
    else if (node.material !== undefined && node.material.name.startsWith('editor:')) node.material.dispose()
  })
}
function rebuildSceneObjects() {
  transform.detach()
  for (const root of roots.values()) { scene.remove(root); disposeTree(root) }
  roots.clear()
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
  const root = id ? roots.get(id) : null
  if (root) {
    transform.attach(root)
    boxHelper.visible = true
    boxHelper.setFromObject(root)
  } else {
    transform.detach()
    boxHelper.visible = false
  }
  renderObjectList()
  renderInspector()
}
function renderObjectList() {
  listElement.replaceChildren()
  document.querySelector('#object-count')!.textContent = String(documentState.objects.length)
  for (const object of [...documentState.objects].reverse()) {
    const button = document.createElement('button')
    button.className = `object-item${object.id === selectedId ? ' active' : ''}`
    button.title = `${object.name} · ${object.model}`
    const type = document.createElement('span'); type.className = 'type'; type.textContent = MODEL_LABELS[object.model] ?? object.model
    const name = document.createElement('span'); name.className = 'objname'; name.textContent = object.name
    button.append(type, name)
    button.addEventListener('click', () => selectObject(object.id))
    listElement.append(button)
  }
  if (!documentState.objects.length) listElement.innerHTML = '<div class="empty">Уровень пока пуст.</div>'
}
function field(label: string, content: HTMLElement, id?: string) {
  const row = document.createElement('div')
  row.className = 'field'
  if (id) row.id = id
  const caption = document.createElement('label'); caption.textContent = label
  row.append(caption, content)
  return row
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
  const name = document.createElement('input'); name.value = object.name; name.maxLength = 120
  name.addEventListener('change', () => { pushUndo(); object.name = name.value || object.model; const root = roots.get(object.id); if (root) root.name = object.name; renderObjectList(); changed() })
  inspectorElement.append(field('Имя', name))
  const model = document.createElement('div'); model.className = 'small'; model.textContent = MODEL_LABELS[object.model] ?? object.model
  inspectorElement.append(field('Модель', model))
  const addVector = (title: string, key: 'position' | 'rotation' | 'scale', factor = 1, suffix = '') => {
    const values = document.createElement('div'); values.className = 'triplet'
    object[key].forEach((value, index) => {
      const input = document.createElement('input'); input.type = 'number'; input.step = key === 'rotation' ? '1' : '0.1'; input.value = String(key === 'rotation' ? THREE.MathUtils.radToDeg(value) : value); input.title = ['X', 'Y', 'Z'][index]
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
  addVector('Масштаб', 'scale')
  if (PRIMITIVE_MODELS.includes(object.model as typeof PRIMITIVE_MODELS[number])) {
    const color = document.createElement('input'); color.type = 'color'; color.value = object.color ?? '#888888'
    let colorHistorySaved = false
    color.addEventListener('input', () => {
      if (!colorHistorySaved) { pushUndo(); colorHistorySaved = true }
      object.color = color.value
      const root = roots.get(object.id)
      root?.traverse((node) => { if (node instanceof THREE.Mesh && node.material instanceof THREE.MeshStandardMaterial) node.material.color.set(color.value) })
      changed()
    })
    inspectorElement.append(field('Цвет', color, 'color-field'))
  }
  inspectorElement.append(document.createElement('hr'))
  const actions = document.createElement('div'); actions.className = 'actions'
  const duplicate = document.createElement('button'); duplicate.textContent = 'Дублировать'; duplicate.addEventListener('click', duplicateSelected)
  const remove = document.createElement('button'); remove.className = 'danger'; remove.textContent = 'Удалить'; remove.addEventListener('click', deleteSelected)
  actions.append(duplicate, remove); inspectorElement.append(actions)
  const help = document.createElement('p'); help.className = 'small'; help.textContent = 'Поворот вводится в градусах. Трансформируйте выбранную модель gizmo-инструментом или числами выше.'
  inspectorElement.append(help)
}
function addModel(model: EditorModel) {
  pushUndo()
  const object = makeObject(model)
  documentState.objects.push(object)
  roots.set(object.id, createVisual(object)); scene.add(roots.get(object.id)!)
  changed(); selectObject(object.id)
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
  selectedId = null; changed(); selectObject(null)
}
function undo() {
  const previous = undoStack.pop(); if (!previous) return
  redoStack.push(copyDocument()); documentState = previous; dirty = true; selectedId = null; rebuildSceneObjects(); updateHistoryButtons(); changed()
}
function redo() {
  const next = redoStack.pop(); if (!next) return
  undoStack.push(copyDocument()); documentState = next; dirty = true; selectedId = null; rebuildSceneObjects(); updateHistoryButtons(); changed()
}
function pointerSelect(event: PointerEvent) {
  if (event.button !== 0 || transform.dragging) return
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
renderer.domElement.addEventListener('pointerdown', pointerSelect)
transform.addEventListener('mouseDown', () => pushUndo())
transform.addEventListener('objectChange', () => {
  const root = transform.object
  if (!root) return
  const object = documentState.objects.find((item) => item.id === root.userData.levelObjectId)
  if (!object) return
  object.position = root.position.toArray() as Vec3Tuple
  object.rotation = [root.rotation.x, root.rotation.y, root.rotation.z]
  object.scale = root.scale.toArray() as Vec3Tuple
  boxHelper.setFromObject(root)
  changed()
})
transform.addEventListener('mouseUp', () => { renderInspector(); updateHistoryButtons() })

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init)
  const data = await response.json() as T & { error?: string }
  if (!response.ok) throw new Error(data.error ?? `HTTP ${response.status}`)
  return data
}
async function refreshLevelList(selectName?: string) {
  const { levels } = await api<{ levels: string[] }>('/__level-editor/api/levels')
  levelSelect.replaceChildren()
  for (const level of levels) { const option = document.createElement('option'); option.value = level; option.textContent = level; levelSelect.append(option) }
  if (selectName && levels.includes(selectName)) levelSelect.value = selectName
}
async function loadLevel(name = levelSelect.value) {
  if (!name) { setStatus('Сначала сохраните новый файл', true); return }
  try {
    const { document: loaded } = await api<{ document: LevelDocument }>(`/__level-editor/api/level?name=${encodeURIComponent(name)}`)
    if (!isLevelDocument(loaded)) throw new Error('Некорректный формат уровня')
    documentState = loaded; levelName.value = name; dirty = false; selectedId = null; undoStack.length = 0; redoStack.length = 0; idCounter = 1
    rebuildSceneObjects(); updateHistoryButtons(); setStatus(`Загружен · levels/editor/${name}.json`)
  } catch (error) { setStatus(error instanceof Error ? error.message : 'Ошибка загрузки', true) }
}
async function saveLevel(): Promise<boolean> {
  const name = levelName.value.trim()
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(name)) { setStatus('Имя файла: латиница, цифры, _ или -', true); return false }
  documentState.name = name
  try {
    const result = await api<{ saved: string; path: string }>('/__level-editor/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, document: documentState }) })
    dirty = false; setStatus(`Сохранено в ${result.path}`); await refreshLevelList(name); return true
  } catch (error) { setStatus(error instanceof Error ? error.message : 'Ошибка сохранения', true); return false }
}

document.querySelector<HTMLButtonElement>('#new-level')!.addEventListener('click', () => {
  if (dirty && !window.confirm('Есть несохранённые изменения. Создать новый пустой уровень?')) return
  pushUndo(); documentState = { version: 1, name: 'new-level', spawn: [0, 0, 0], objects: [] }; levelName.value = 'new-level'; selectedId = null; dirty = true
  rebuildSceneObjects(); updateHistoryButtons(); setStatus('Новый уровень — сохраните его в репозиторий')
})
document.querySelector<HTMLButtonElement>('#add-model')!.addEventListener('click', () => addModel(modelPicker.value as EditorModel))
document.querySelector<HTMLButtonElement>('#spawn-from-selected')!.addEventListener('click', () => {
  const selected = selectedId ? roots.get(selectedId) : null
  if (!selected) { setStatus('Сначала выберите модель', true); return }
  pushUndo(); const bounds = new THREE.Box3().setFromObject(selected); const center = bounds.getCenter(new THREE.Vector3())
  documentState.spawn = [center.x, bounds.max.y + 0.08, center.z]; renderSpawnFields(); changed()
})
document.querySelector<HTMLButtonElement>('#save')!.addEventListener('click', () => void saveLevel())
document.querySelector<HTMLButtonElement>('#playtest')!.addEventListener('click', async () => {
  if (!await saveLevel()) return
  window.open(`/?levelPreview=${encodeURIComponent(levelName.value.trim())}`, '_blank', 'noopener')
})
document.querySelector<HTMLButtonElement>('#load')!.addEventListener('click', () => void loadLevel())
document.querySelector<HTMLButtonElement>('#undo')!.addEventListener('click', undo)
document.querySelector<HTMLButtonElement>('#redo')!.addEventListener('click', redo)
levelSelect.addEventListener('change', () => { levelName.value = levelSelect.value })
document.addEventListener('keydown', (event) => {
  const target = event.target
  const typing = target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement
  const key = event.key.toLowerCase()
  if ((event.ctrlKey || event.metaKey) && key === 's') { event.preventDefault(); void saveLevel(); return }
  if (typing) return
  if ((event.ctrlKey || event.metaKey) && key === 'd') { event.preventDefault(); duplicateSelected() }
  else if (event.key === 'Delete' || event.key === 'Backspace') deleteSelected()
  else if (key === 'w') transform.setMode('translate')
  else if (key === 'e') transform.setMode('rotate')
  else if (key === 'r') transform.setMode('scale')
  else if ((event.ctrlKey || event.metaKey) && key === 'z') { event.preventDefault(); event.shiftKey ? redo() : undo() }
})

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
  renderer.render(scene, camera)
}
animate()

void (async () => {
  try {
    await refreshLevelList('starter-bunker')
    if (levelSelect.options.length) await loadLevel(levelSelect.value)
    else { setStatus('Нет уровней: добавьте модели и сохраните файл') }
  } catch (error) { setStatus('Не удалось подключиться к файловому API. Запустите npm run dev.', true); console.error(error) }
})()
