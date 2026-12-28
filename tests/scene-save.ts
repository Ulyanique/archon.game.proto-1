// Тесты сохранения, загрузки и восстановления авторских сцен ARCHON:
// изоляция слотов от открытого мира, логика без повторного event.start, анимация, вода, свет, актёры, reload-recovery.
import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { X } from '../src/engine/ctx'
import { engine } from '../src/engine/engine'
import type { Graph } from '../src/engine/graph/types'
import { validateGraph } from '../src/engine/graph/validate'
import { LOGIC_REGISTRY } from '../src/engine/logic/nodes'
import { LogicRuntime, type LogicHost } from '../src/engine/logic/vm'
import { createScene } from '../src/engine/scene/create'
import { ObjectMotion } from '../src/engine/scene/motion'
import {
  clearSceneRecoveryActive,
  getSceneRecoveryActive,
  isSceneRecoveryActive,
  isValidSceneSaveState,
  parseSceneSlotKey,
  sceneRecoverySlotKey,
  sceneSlotKey,
  setSceneRecoveryActive,
} from '../src/engine/scene/save-state'
import { SceneRuntime } from '../src/engine/scene/runtime'
import { SceneView } from '../src/engine/scene/view'
import { setSceneWater } from '../src/engine/water/state'
import { useGame } from '../src/game/store'
import { deleteSave, listSaves, readSave, writeSave } from '../src/engine/saves'
import { listSceneSaves } from '../src/engine/saves/slots'
import { resetDbConnection } from '../src/engine/saves/storage'
import {
  clearEmergencySceneSave,
  clearEmergencyGameSave,
  GAME_RECOVERY_SLOT,
  isGameRecoveryActive,
  writeEmergencySceneSave,
  writeEmergencyGameSave,
} from '../src/engine/saves/session-recovery'

const globals = globalThis as any
const prevStorage = globals.localStorage
const store = new Map<string, string>()
globals.localStorage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => { store.set(key, String(value)) },
  removeItem: (key: string) => { store.delete(key) },
  clear: () => store.clear(),
  key: (index: number) => [...store.keys()][index] ?? null,
  get length() { return store.size },
} as Storage

const noopModel = () => Promise.reject(new Error('нет моделей'))
const createPhysStub = () => {
  const owners = new Map<number, any>()
  return {
    removed: [] as any[],
    raycast: () => null,
    removeBody: (b: any) => { b && (b.__removed = true) },
    world: {
      createRigidBody: (_desc: any) => {
        let pos = { x: 0, y: 0, z: 0 }
        let rot = { x: 0, y: 0, z: 0, w: 1 }
        return {
          isKinematic: () => true,
          isDynamic: () => false,
          translation: () => pos,
          rotation: () => rot,
          setTranslation: (p: any) => { pos = { x: p.x, y: p.y, z: p.z } },
          setNextKinematicTranslation: () => {},
          setRotation: (q: any) => { rot = { x: q.x, y: q.y, z: q.z, w: q.w } },
          setNextKinematicRotation: () => {},
          setLinvel: () => {},
          setAngvel: () => {},
        }
      },
      createCollider: () => ({ handle: Math.floor(Math.random() * 1e6), setEnabled: () => {} }),
    },
    owners,
    own: (col: any, owner: any) => { owners.set(col.handle, owner) },
    staticBox: () => ({ handle: Math.floor(Math.random() * 1e6), setEnabled: () => {} }),
    dynamicBody: (x: number, y: number, z: number) => {
      let pos = { x, y, z }, rot = { x: 0, y: 0, z: 0, w: 1 }
      const rb = {
        translation: () => pos,
        rotation: () => rot,
        mass: () => 10,
        setTranslation: (p: any) => { pos = { x: p.x, y: p.y, z: p.z } },
        setRotation: (q: any) => { rot = { x: q.x, y: q.y, z: q.z, w: q.w } },
        setLinvel: () => {},
        setAngvel: () => {},
      }
      const col = { handle: Math.floor(Math.random() * 1e6), setEnabled: () => {} }
      owners.set(col.handle, { kind: 'prop' })
      return { rb, col }
    },
  }
}

try {
  resetDbConnection()
  store.clear()

  // 1. Изоляция слотов открытого мира и слотов авторских сцен.
  await writeSave('auto', { character: { level: 1, name: 'Мир' }, hp: 100, flags: { bunker_mode: true } }, 'Бункер авто')
  await writeSave('slot1', { character: { level: 5, name: 'Мир' }, hp: 88, flags: { bunker_mode: false } }, 'Пустошь слот 1')
  await writeSave('slot2', { character: { level: 6, name: 'Мир' }, hp: 77, flags: { bunker_mode: false } }, 'Пустошь слот 2')

  const scenePayloadA = {
    character: { level: 2, name: 'Сталкер' },
    hp: 64,
    pos: { x: 3, y: 0.5, z: -4, yaw: 1.2, pitch: -0.1 },
    flags: { editor_level_preview: true, bunker_mode: false, door_open: true },
    scene: { version: 1, sceneId: 'zastava', sceneName: 'Застава', hours: 14.25, objects: {}, sounds: {}, props: {}, actors: {}, logic: { started: true, time: 4.5, variables: { alarm: true }, instances: [] } },
  }
  const scenePayloadB = {
    character: { level: 3, name: 'Разведчик' },
    hp: 92,
    pos: { x: -2, y: 1, z: 5, yaw: 0.4, pitch: 0 },
    flags: { editor_level_preview: true, bunker_mode: false },
    scene: { version: 1, sceneId: 'outpost', sceneName: 'Форпост', hours: 8, objects: {}, sounds: {}, props: {}, actors: {}, logic: { started: true, time: 1, variables: {}, instances: [] } },
  }
  assert.equal(isValidSceneSaveState(scenePayloadA.scene), true)
  assert.equal(isValidSceneSaveState({ ...scenePayloadA.scene, hours: NaN }), false)
  assert.equal(isValidSceneSaveState({ ...scenePayloadA.scene, version: 9 }), false)
  assert.equal(parseSceneSlotKey(sceneSlotKey('zastava', 'slot1'))?.sceneId, 'zastava')
  assert.equal(parseSceneSlotKey(sceneRecoverySlotKey('zastava'))?.slot, 'recovery')

  await writeSave(sceneSlotKey('zastava', 'slot1'), scenePayloadA, 'Застава · слот 1 · ур. 2')
  await writeSave(sceneSlotKey('zastava', 'slot2'), { ...scenePayloadA, hp: 50 }, 'Застава · слот 2 · ур. 2')
  await writeSave(sceneSlotKey('outpost', 'slot1'), scenePayloadB, 'Форпост · слот 1 · ур. 3')

  // Слоты открытого мира не затронуты!
  assert.equal((await readSave('auto'))?.data.hp, 100)
  assert.equal((await readSave('slot1'))?.data.hp, 88)
  assert.equal((await readSave('slot2'))?.data.hp, 77)
  assert.equal((await readSave(sceneSlotKey('zastava', 'slot1')))?.data.hp, 64)
  assert.equal((await readSave(sceneSlotKey('outpost', 'slot1')))?.data.hp, 92)

  // listSceneSaves и listSaves корректно различают миры и сцены.
  const zastavaList = await listSceneSaves('zastava')
  assert.equal(zastavaList.length, 2)
  assert.ok(zastavaList.every((s) => s.kind === 'scene' && s.sceneId === 'zastava'))
  const allSaves = await listSaves()
  assert.equal(allSaves.filter((s) => s.kind === 'world').length, 3)
  assert.equal(allSaves.filter((s) => s.kind === 'scene').length, 3)
  assert.equal(allSaves.find((s) => s.slot === sceneSlotKey('zastava', 'slot1'))?.sceneName, 'Застава')

  // Удаление слота сцены удаляет только его, не затрагивая мир и соседние сцены.
  await deleteSave(sceneSlotKey('zastava', 'slot1'))
  assert.equal(await readSave(sceneSlotKey('zastava', 'slot1')), null)
  assert.ok(await readSave(sceneSlotKey('zastava', 'slot2')))
  assert.ok(await readSave(sceneSlotKey('outpost', 'slot1')))
  assert.equal((await readSave('slot1'))?.data.hp, 88)

  // 2. Аварийное восстановление сцены после перезагрузки браузера не смешивается с открытым миром.
  setSceneRecoveryActive('zastava', 'Застава')
  assert.equal(isSceneRecoveryActive(), true)
  assert.equal(isGameRecoveryActive(), false, 'открытый мир не помечен для восстановления при активной сцене')
  assert.deepEqual(getSceneRecoveryActive(), { sceneId: 'zastava', sceneName: 'Застава' })

  const olderScene = { ...scenePayloadA, hp: 55 }
  const newerScene = { ...scenePayloadA, hp: 49 }
  await writeSave(sceneRecoverySlotKey('zastava'), olderScene, 'Сцена · контрольная точка')
  writeEmergencySceneSave('zastava', newerScene, 'Сцена · аварийная копия', undefined, Date.now() + 5000)
  const rec = await readSave(sceneRecoverySlotKey('zastava'))
  assert.equal(rec?.data.hp, 49, 'новая аварийная копия сцены побеждает старую запись')
  assert.equal(rec?.restoredFromEmergency, true)
  clearEmergencySceneSave('zastava')
  assert.equal((await readSave(sceneRecoverySlotKey('zastava')))?.data.hp, 55)
  clearSceneRecoveryActive()
  await deleteSave(sceneRecoverySlotKey('zastava'))
  assert.equal(await readSave(sceneRecoverySlotKey('zastava')), null)

  // 3. LogicRuntime: сохранение и восстановление переменных, once, toggle и отсутствие повторного event.start.
  const scene = createScene('zastava', 'Застава', 'outpost')
  scene.look.water = { level: 0.5, waves: 0.3, shallow: '#4b7f8c', deep: '#103344', clarity: 4 }
  const doorObj = scene.objects.find((o) => !o.hidden && ((o.kind === 'mesh' && !!o.mesh && !!scene.meshes[o.mesh]) || o.kind === 'wall'))!
  scene.objects.push(
    { id: 'test-lamp', name: 'Лампа', kind: 'light', position: [1, 2, 1], rotation: [0, 0, 0], scale: [1, 1, 1], light: { type: 'point', color: '#ffaa44', intensity: 2.5, range: 10, angle: 45, shadow: false, flicker: 0 } },
    { id: 'test-sound', name: 'Генератор', kind: 'sound', position: [2, 1, 2], rotation: [0, 0, 0], scale: [1, 1, 1], sound: { type: 'generator', volume: 0.6, radius: 8, enabled: true } },
  )
  const logicDoc: Graph = {
    version: 1,
    nodes: [
      { id: 'start', type: 'event.start', x: 0, y: 0 },
      { id: 'seq', type: 'flow.sequence', x: 120, y: 0 },
      { id: 'setBoot', type: 'var.set', x: 260, y: 0, values: { name: 'boot', value: 1 } },
      { id: 'msgStart', type: 'world.message', x: 420, y: 0, values: { text: 'ЗАПУСК' } },
      { id: 'tickOnce', type: 'event.timer', x: 0, y: 150, values: { seconds: 0.2 } },
      { id: 'once', type: 'flow.once', x: 200, y: 150 },
      { id: 'addOnce', type: 'var.add', x: 400, y: 150, values: { name: 'onceHits', value: 1 } },
      { id: 'useEvt', type: 'event.use', x: 0, y: 300 },
      { id: 'toggle', type: 'flow.toggle', x: 200, y: 300 },
      { id: 'addA', type: 'var.add', x: 420, y: 280, values: { name: 'tog', value: 1 } },
      { id: 'addB', type: 'var.add', x: 420, y: 360, values: { name: 'tog', value: 10 } },
    ],
    links: [
      { id: 'l1', from: 'start', out: 'then', to: 'seq', in: 'run' },
      { id: 'l2', from: 'seq', out: 'a', to: 'setBoot', in: 'run' },
      { id: 'l3', from: 'seq', out: 'b', to: 'msgStart', in: 'run' },
      { id: 'l4', from: 'tickOnce', out: 'then', to: 'once', in: 'run' },
      { id: 'l5', from: 'once', out: 'then', to: 'addOnce', in: 'run' },
      { id: 'l6', from: 'useEvt', out: 'then', to: 'toggle', in: 'run' },
      { id: 'l7', from: 'toggle', out: 'a', to: 'addA', in: 'run' },
      { id: 'l8', from: 'toggle', out: 'b', to: 'addB', in: 'run' },
    ],
  }
  assert.deepEqual(validateGraph(logicDoc, LOGIC_REGISTRY), [])

  const makeHost = (log: string[], clock: { h: number }): LogicHost => ({
    playerPosition: () => [0, 0, 0],
    objectPosition: () => [0, 0, 0],
    moveObject: () => {},
    rotateObject: () => {},
    setVisible: () => {},
    setLight: () => {},
    setLightColor: () => {},
    impulse: () => {},
    setSound: () => {},
    heal: () => {},
    damage: () => {},
    teleport: () => {},
    give: () => {},
    hasItem: () => false,
    setFlag: () => {},
    getFlag: () => false,
    message: (t) => log.push(t),
    sound: () => {},
    setTime: () => {},
    hour: () => clock.h,
    quest: () => {},
    mood: () => {},
  })

  const logs1: string[] = [], clock1 = { h: 12 }
  const lr1 = new LogicRuntime(makeHost(logs1, clock1))
  lr1.add(logicDoc, 'door')
  lr1.update(0.016)
  for (let i = 0; i < 20; i++) lr1.update(0.05) // once сработал -> onceHits = 1
  // Нажимаем «использовать» 1 раз: toggle уходит в состояние 1 (tog = 1).
  lr1.usePrompts()[0]!.run()
  assert.deepEqual(logs1, ['ЗАПУСК'])
  assert.equal((lr1.saveState().variables as Record<string, unknown>).tog, 1)
  const savedLogic = JSON.parse(JSON.stringify(lr1.saveState()))

  const logs2: string[] = [], clock2 = { h: 12 }
  const lr2 = new LogicRuntime(makeHost(logs2, clock2))
  lr2.add(logicDoc, 'door')
  lr2.restoreState(savedLogic)
  lr2.update(0.05)
  for (let i = 0; i < 20; i++) lr2.update(0.05) // once уже израсходован -> onceHits остаётся 1, ЗАПУСК не повторяется!
  assert.deepEqual(logs2, [], 'event.start не срабатывает повторно после восстановления')
  assert.equal((lr2.saveState().variables as Record<string, unknown>).boot, 1)
  assert.equal((lr2.saveState().variables as Record<string, unknown>).onceHits, 1)
  // Следующее нажатие «использовать» после восстановления должно пойти по ветке B (tog = 1 + 10 = 11)!
  lr2.usePrompts()[0]!.run()
  assert.equal((lr2.saveState().variables as Record<string, unknown>).tog, 11, 'flow.toggle сохранил направление после восстановления')

  // 4. ObjectMotion: сохранение и продолжение анимации на середине.
  const viewA = new SceneView({ baker: null, loadModel: noopModel })
  viewA.sync(scene)
  const objViewA = viewA.objects.get(doorObj.id)!
  const motA = new ObjectMotion(objViewA)
  motA.moveTo([0, 2, 0], 1.0, true)
  motA.rotateTo([0, 90, 0], 1.0, true)
  motA.step(0.5)
  const savedMot = JSON.parse(JSON.stringify(motA.saveState()))
  const midY = objViewA.root.position.y
  viewA.dispose()

  const viewB = new SceneView({ baker: null, loadModel: noopModel })
  viewB.sync(scene)
  const objViewB = viewB.objects.get(doorObj.id)!
  const motB = new ObjectMotion(objViewB)
  motB.restoreState(savedMot)
  assert.ok(Math.abs(objViewB.root.position.y - midY) < 1e-4, 'объект встал ровно в сохранённую середину движения')
  motB.step(0.6)
  assert.ok(Math.abs(objViewB.root.position.y - (doorObj.position[1] + 2)) < 1e-3, 'движение завершилось в целевой точке')
  viewB.dispose()

  // 5. SceneRuntime: полный цикл saveState -> JSON -> restoreState (часы, вода, двери, свет, звук, логика).
  X.scene = new THREE.Scene()
  X.camera = new THREE.PerspectiveCamera()
  X.renderer = { toneMappingExposure: 1.15 } as any
  X.actors = []
  X.props = []
  X.propMods = {}
  X.projectiles = []
  X.fxLights = []
  X.fxMeshes = []
  X.lifts = []
  X.doors = []
  X.interactables = []
  X.now = 0
  X.phys = createPhysStub() as any
  useGame.setState({ screen: 'game', time: 10, flags: { editor_level_preview: true }, character: { ...useGame.getState().character, level: 2, name: 'Тест' } })

  const rt1 = new SceneRuntime(scene, noopModel)
  await rt1.prepare()
  rt1.attach()
  rt1.populate()
  assert.ok(rt1.view.objects.has(doorObj.id), `объект ${doorObj.id} в view; errors=${JSON.stringify([...rt1.view.errors.entries()])}`)
  const lamp1 = (rt1 as any).lamps.find((l: any) => l.id === 'test-lamp')
  // Меняем состояние сцены: время, видимость, положение объекта, лампу (цвет и мощность), звук.
  ;(rt1 as any).hours = 17.4
  const firstObj = rt1.view.objects.get(doorObj.id)!
  firstObj.root.position.y += 1.5
  rt1.view.root.updateMatrixWorld(true)
  firstObj.root.visible = !doorObj.hidden
  lamp1.level = 7.25
  lamp1.color.set('#33ddff')
  ;(rt1 as any).soundEnabled.set('test-sound', false)
  const savedState = JSON.parse(JSON.stringify(rt1.saveState()))
  assert.equal(isValidSceneSaveState(savedState), true, 'снимок SceneRuntime валиден после JSON round-trip')
  assert.equal(savedState.sceneId, 'zastava')
  assert.equal(savedState.sceneName, 'Застава')
  assert.equal(savedState.hours, 17.4)
  assert.equal(savedState.objects['test-lamp']?.lamp?.color?.toLowerCase(), '#33ddff')
  assert.equal(savedState.sounds['test-sound'], false)
  rt1.dispose()

  // Восстанавливаем в чистый SceneRuntime.
  const rt2 = new SceneRuntime(scene, noopModel)
  await rt2.prepare()
  rt2.attach()
  rt2.populate()
  rt2.restoreState(savedState)
  assert.ok(Math.abs(rt2.view.objects.get(doorObj.id)!.root.position.y - (doorObj.position[1] + 1.5)) < 1e-4)
  assert.equal(useGame.getState().time, 17.4)
  const lamp2 = (rt2 as any).lamps.find((l: any) => l.id === 'test-lamp')
  assert.equal(lamp2.level, 7.25)
  assert.equal(`#${lamp2.color.getHexString()}`, '#33ddff')
  assert.equal((rt2 as any).soundEnabled.get('test-sound'), false)
  rt2.dispose()
  setSceneWater(undefined)

  // 6. В режиме предпросмотра студии (embedded = true) слоты игры защищены.
  engine.embedded = true
  assert.equal(await engine.saveGame('slot1'), false, 'embedded-предпросмотр студии не пишет в игровые слоты')
  assert.equal(await readSave('slot1')!.then((r) => r?.data.hp), 88, 'слот открытого мира остался нетронутым')
  engine.embedded = false

  // Чистим за собой.
  await deleteSave('auto'); await deleteSave('slot1'); await deleteSave('slot2')
  await deleteSave(sceneSlotKey('zastava', 'slot2')); await deleteSave(sceneSlotKey('outpost', 'slot1'))
  clearEmergencyGameSave(); clearEmergencySceneSave('zastava')
  console.log('SCENE SAVE OK: изоляция слотов, listSaves, аварийное восстановление, LogicRuntime, ObjectMotion, SceneRuntime, защита embedded')
} finally {
  resetDbConnection()
  setSceneWater(undefined)
  globals.localStorage = prevStorage
}
