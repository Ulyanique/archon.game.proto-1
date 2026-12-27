import { type Character } from '../rules'
import { type Dialogue, type TermDef } from '../story'

export type TabId =
  | 'character'
  | 'inventory'
  | 'skills'
  | 'perks'
  | 'quests'
  | 'map'
  | 'journal'
  | 'factions'
  | 'companion'
  | 'archive'
  | 'guide'
  | 'system'
  | 'debug'

export type Quality = 'low' | 'medium' | 'high' | 'ultra'

export interface QuestState {
  stage: string
  status: 'active' | 'done' | 'failed'
  outcome?: string
  log: string[]
}

export interface Note {
  id: number
  text: string
  kind: 'info' | 'good' | 'bad' | 'xp' | 'warn'
}

export interface Settings {
  quality: Quality
  fov: number
  sens: number
  sensAim: number
  invertY: boolean
  accel: boolean
  volMaster: number
  volMusic: number
  volSfx: number
  volAmb: number
  volVoice: number
  survival: 0 | 1 | 2
  showMinimap: boolean
  showCompass: boolean
  showMarkers: boolean
  showThreat: boolean
  showFps: boolean
  autosave: boolean
  bindings: Record<string, string>
  shadows: boolean
  /** кап суммы, которую торговец может выплатить за ваши вещи (0 — без лимита) */
  traderCash: boolean
  /** цветокоррекция кадра для дальтоников */
  colorblind: 'none' | 'deuteranopia' | 'protanopia' | 'tritanopia'
  /** масштаб интерфейса: 1 = 100% */
  uiScale: number
  /** отключить покачивание и тряску камеры */
  noShake: boolean
  /** решения на время ждут сколько нужно */
  noRush: boolean
}

export interface DialogueState {
  npc: string
  node: string
  lastCheck?: string
  custom?: { speaker: string; text: string }
  customGraph?: Dialogue
  displayName?: string
  displayRole?: string
  /** история реплик текущего разговора */ history?: { name: string; text: string }[]
}

export interface ShopState {
  id: string
  npcName: string
}

export type HomeUi = 'sleep' | 'stash' | 'radio' | null

export interface GameState {
  screen: 'title' | 'create' | 'game'
  menu: TabId | null
  paused: boolean
  dialogue: DialogueState | null
  terminal: { id: string; custom?: TermDef } | null
  shop: ShopState | null
  /** открыта доска работ */
  jobsOpen: boolean
  /** открыто окно дома игрока (сон у кровати или личный ящик) */
  homeUi: HomeUi
  /** фон титульного экрана готов (3D-сцена собрана) */
  titleReady: boolean
  locked: boolean

  character: Character
  hp: number
  stamina: number
  ap: number
  hunger: number
  thirst: number
  rad: number
  bleeding: boolean
  infection: boolean
  inventory: Record<string, number>
  /** постоянный личный ящик дома игрока */
  stash: Record<string, number>
  equipped: { weapon: string; armor: string | null }
  quick: (string | null)[]
  mags: Record<string, number>
  cond: Record<string, number>
  money: number
  flags: Record<string, any>
  quests: Record<string, QuestState>
  rep: Record<string, number>
  lore: string[]
  discovered: string[]
  companion: { id: string; active: boolean; approval: number; waiting: boolean; present: boolean }
  time: number
  economy: Record<string, number>
  settings: Settings
  notes: Note[]
  log: string[]
  tactical: boolean
  aiming: boolean
  aimPart: 'head' | 'torso' | 'arms' | 'legs'
  interactPrompt: string | null
  target: { name: string; hp: number; max: number; part?: string; chance?: number } | null
  pose: { x: number; y: number; z: number; yaw: number }
  radar: { x: number; z: number; k: number }[]
  fps: number
  holdPrompt: string | null
  intro: boolean
  hudMsg: string | null
  threat: number
  gameOver: boolean
  hacked: Record<string, boolean>
  known: string[]
  stats: { kills: number; peaceful: number; secrets: number }

  set: (p: Partial<GameState>) => void
  patch: (fn: (s: GameState) => Partial<GameState>) => void
  note: (text: string, kind?: Note['kind']) => void
}
