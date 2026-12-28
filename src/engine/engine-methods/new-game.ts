import { startingKit } from '../../game/creation'
import { HOME_SPAWN, INITIAL_HOME_STASH } from '../../game/home'
import { X } from '../ctx'
import { derived, type Character } from '../../game/rules'
import { useGame } from '../../game/store'
import type { Engine } from '../engine'
import { resolveLevelSpawnYaw, resolveLevelStartState } from '../level-editor/start-state'
import { clearSceneRecoveryActive } from '../scene/save-state'
import { checkpointGameSession } from './game-recovery'
export function EngineNewGame(this: Engine, ch: Character): void {
  const kit = startingKit(ch)
  const d = derived(ch)
  const authored = this.editorLevelDocument !== null || this.sceneRuntime !== null
  const startState = resolveLevelStartState(this.editorLevelDocument?.startState)
  useGame.setState({
    character: { ...ch, skillPoints: 0, perkPoints: 0 },
    hp: d.hpMax,
    stamina: d.staminaMax,
    ap: d.apMax,
    hunger: 0,
    thirst: 0,
    rad: startState?.radiation ?? 0,
    bleeding: false,
    infection: false,
    inventory: kit.inventory,
    stash: { ...INITIAL_HOME_STASH },
    equipped: kit.equipped,
    quick: ['w_pistol', 'w_crowbar', 'm_stim', 'm_bandage', null, null, null, null],
    mags: { w_pistol: 12, w_smg: 30, w_shotgun: 6 },
    cond: {},
    money: kit.money,
    flags: { power: startState?.power ?? 0.35, bunker_mode: !authored, ...(authored ? { editor_level_preview: true } : {}) },
    quests: {},
    rep: { settlers: 0, cult: 0, machines: -10, raiders: 0 },
    lore: ['archon'],
    discovered: [],
    companion: { id: 'kira', active: false, approval: 0, waiting: false, present: false },
    time: this.sceneRuntime?.document.look.time ?? startState?.time ?? 9.5,
    economy: { energy: 0.25, food: 0, water: 0, metal: 0, electronics: 0, medical: 0 },
    stats: { kills: 0, peaceful: 0, secrets: 0 },
    log: [],
    notes: [],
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
    intro: true,
    target: null,
    hacked: {},
  })
  this.stopTitleBackdrop()
  this.clearEditorLevelScene()
  if (this.sceneRuntime) {
    this.sceneRuntime.attach()
    X.phys.step()
    this.reset(this.sceneRuntime.spawn, {})
    this.sceneRuntime.populate()
    this.introRemaining = 0
  } else if (this.editorLevelDocument) {
    this.buildEditorLevelPreview(this.editorLevelDocument)
    X.phys.step() // Flush the newly-authored static colliders before reset's floor raycast.
    const [x, y, z] = this.editorLevelDocument.spawn
    this.reset({ x, y, z, yaw: resolveLevelSpawnYaw(this.editorLevelDocument.spawnYaw), pitch: 0 }, {})
    this.spawnEditorLevelBehaviors(this.editorLevelDocument)
    this.introRemaining = 0
  } else {
    this.reset({ ...HOME_SPAWN }, {})
    this.introRemaining = 14
  }
  if (!authored) clearSceneRecoveryActive()
  checkpointGameSession.call(this)
  this.warmWorld()
}
