import { resetBoat, validBoatSave } from '../vehicles/boat/runtime'
import { isSwimming } from '../water/swimming'
import { MAX_AIR } from '../water/config'
import { waterAt } from '../water/column'
import { sceneWater } from '../water/state'
import { X } from '../ctx'
import { resetBuggy } from '../vehicles/buggy'
import { G, useGame } from '../../game/store'
import { sceneProblem } from '../scene/validate'
import {
  clearSceneRecoveryActive,
  isValidSceneSaveState,
  parseSceneSlotKey,
  sceneRecoverySlotKey,
  setSceneRecoveryActive,
} from '../scene/save-state'
import { GAME_RECOVERY_SLOT, setGameRecoveryActive } from '../saves/session-recovery'
import { readSave } from '../saves/slots'
import type { Engine } from '../engine'
import { checkpointGameSession } from './game-recovery'

const isFiniteVec = (p: unknown): p is { x: number; y: number; z: number; yaw: number; pitch: number } =>
  !!p && typeof p === 'object' &&
  Number.isFinite((p as any).x) && Number.isFinite((p as any).y) && Number.isFinite((p as any).z) &&
  Number.isFinite((p as any).yaw) && Number.isFinite((p as any).pitch)

export async function EngineLoadGame(this: Engine, slot: string, options: { keepRecoveryActive?: boolean } = {}): Promise<boolean> {
  const r = await readSave(slot)
  if (!r) {
    G().note('Сохранение повреждено или отсутствует', 'bad')
    return false
  }
  const d = r.data
  const parsedSlot = parseSceneSlotKey(slot)
  const isSceneSave = parsedSlot !== null || d?.scene !== undefined
  if (!isFiniteVec(d?.pos)) {
    G().note('Сохранение повреждено: неверные координаты игрока', 'bad')
    return false
  }

  if (isSceneSave) {
    if (!isValidSceneSaveState(d.scene)) {
      G().note('Сохранение сцены повреждено', 'bad')
      return false
    }
    const savedScene = d.scene
    if (!this.sceneSessionFactory) {
      const mod = await import('../../project/play-session')
      mod.ensureSceneSessionFactory()
    }
    const factory = this.sceneSessionFactory
    if (!factory) {
      G().note('Загрузчик авторских сцен недоступен', 'bad')
      return false
    }
    let document = await factory.loadDocument(savedScene.sceneId).catch(() => null)
    if (!document && savedScene.inlineDocument && sceneProblem(savedScene.inlineDocument) === null) {
      document = savedScene.inlineDocument
    }
    if (!document) {
      G().note(`Сцена «${savedScene.sceneName || savedScene.sceneId}» не найдена — сохранение не загружено`, 'bad')
      return false
    }
    const runtime = factory.createRuntime(document)
    await runtime.prepare()
    const patch: any = {}
    for (const k of [
      'character',
      'hp',
      'stamina',
      'ap',
      'hunger',
      'thirst',
      'rad',
      'bleeding',
      'infection',
      'inventory',
      'stash',
      'equipped',
      'quick',
      'mags',
      'cond',
      'money',
      'flags',
      'quests',
      'rep',
      'lore',
      'discovered',
      'companion',
      'time',
      'economy',
      'stats',
      'hacked',
    ])
      if (d[k] !== undefined) patch[k] = d[k]
    useGame.setState({
      ...patch,
      time: savedScene.hours,
      flags: { ...(patch.flags ?? {}), bunker_mode: false, editor_level_preview: true },
      gameOver: false,
      tactical: false,
      dialogue: null,
      terminal: null,
      shop: null,
      jobsOpen: false,
      homeUi: null,
      menu: null,
      paused: false,
      screen: 'game',
      intro: false,
      target: null,
    })
    this.stopTitleBackdrop()
    this.clearEditorLevelPreview()
    this.sceneRuntime = runtime
    const loadedDoc = document
    this.restartScene = () => this.startScene(loadedDoc, factory.loadModel)
    this.clearEditorLevelScene()
    runtime.attach()
    X.phys.step()
    this.reset({ x: d.pos.x, y: d.pos.y, z: d.pos.z, yaw: d.pos.yaw, pitch: d.pos.pitch }, d.propMods ?? {})
    const sw = sceneWater()
    if (sw) {
      const w = waterAt(d.pos.x, d.pos.z)
      if (w && d.pos.y + 0.9 < w.level + 1) {
        X.player.pos.y = Math.max(w.bottom + 0.95, d.pos.y + 0.9)
        X.player.prev.copy(X.player.pos)
        X.player.body.setTranslation(X.player.pos, true)
        X.player.body.setNextKinematicTranslation(X.player.pos)
        X.player.grounded = false
      }
      X.player.swimming = isSwimming(X.player, w)
    }
    if (typeof d.air === 'number' && Number.isFinite(d.air)) X.player.air = Math.max(0, Math.min(MAX_AIR, d.air))
    runtime.populate()
    runtime.restoreState(savedScene)
    setGameRecoveryActive(false)
    setSceneRecoveryActive(document.id, document.name)
    if (!options?.keepRecoveryActive && parsedSlot?.slot !== GAME_RECOVERY_SLOT) {
      void this.saveGame(GAME_RECOVERY_SLOT)
    }
    if (r.restoredFromBackup) G().note('Основное сохранение сцены повреждено — загружена резервная копия', 'warn')
    if (r.restoredFromEmergency) G().note('Восстановлена аварийная копия сцены', 'warn')
    this.lock()
    this.warmWorld()
    await this.warmed
    return true
  }

  const patch: any = {}
  for (const k of [
    'character',
    'hp',
    'stamina',
    'ap',
    'hunger',
    'thirst',
    'rad',
    'bleeding',
    'infection',
    'inventory',
    'stash',
    'equipped',
    'quick',
    'mags',
    'cond',
    'money',
    'flags',
    'quests',
    'rep',
    'lore',
    'discovered',
    'companion',
    'time',
    'economy',
    'stats',
    'hacked',
  ])
    if (d[k] !== undefined) patch[k] = d[k]
  useGame.setState({
    ...patch,
    gameOver: false,
    tactical: false,
    dialogue: null,
    terminal: null,
    shop: null,
    jobsOpen: false,
    homeUi: null,
    menu: null,
    paused: false,
    screen: 'game',
    intro: false,
    target: null,
  })
  this.stopTitleBackdrop()
  // Загрузка из авторской сцены: сначала освобождается она, иначе два мира наложатся.
  this.clearEditorLevelPreview()
  clearSceneRecoveryActive()
  this.reset({ x: d.pos.x, y: d.pos.y, z: d.pos.z, yaw: d.pos.yaw, pitch: d.pos.pitch }, d.propMods ?? {})
  const water = waterAt(d.pos.x, d.pos.z)
  if (water && d.pos.y + 0.9 < water.level + 1) {
    X.player.pos.y = Math.max(water.bottom + 0.95, d.pos.y + 0.9)
    X.player.prev.copy(X.player.pos)
    X.player.body.setTranslation(X.player.pos, true)
    X.player.body.setNextKinematicTranslation(X.player.pos)
    X.player.grounded = false
  }
  X.player.swimming = isSwimming(X.player, water)
  if (typeof d.air === 'number' && Number.isFinite(d.air)) X.player.air = Math.max(0, Math.min(MAX_AIR, d.air))
  resetBuggy(validBoatSave(d.boat) && d.boat.occupied ? { ...d.vehicle, occupied: false } : d.vehicle)
  resetBoat(d.boat)
  if (r.restoredFromBackup) G().note('Основное сохранение повреждено — загружена резервная копия', 'warn')
  if (r.restoredFromEmergency) G().note('Восстановлена аварийная копия игровой сессии', 'warn')
  this.lock()
  checkpointGameSession.call(this)
  this.warmWorld()
  await this.warmed
  return true
}
export { sceneRecoverySlotKey }
