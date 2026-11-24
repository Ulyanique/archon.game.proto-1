import { create } from 'zustand'
import { ARCHETYPES, BACKGROUNDS, type Character } from './rules'

export type TabId = 'character' | 'inventory' | 'skills' | 'perks' | 'quests' | 'map' | 'journal' | 'factions' | 'companion' | 'archive' | 'system'
export type Quality = 'low' | 'medium' | 'high' | 'ultra'

export interface QuestState { stage: string; status: 'active' | 'done' | 'failed'; outcome?: string; log: string[] }
export interface Note { id: number; text: string; kind: 'info' | 'good' | 'bad' | 'xp' | 'warn' }

export const DEFAULT_BINDINGS: Record<string, string> = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', sprint: 'ShiftLeft', crouch: 'ControlLeft', jump: 'Space',
  use: 'KeyE', reload: 'KeyR', inventory: 'KeyI', character: 'KeyC', map: 'KeyM', journal: 'KeyJ', menu: 'Tab',
  grab: 'KeyF', grenade: 'KeyG', tactical: 'KeyQ', aimpart: 'KeyV', holster: 'KeyH', flash: 'KeyL',
  skills: 'KeyK', factions: 'KeyO', archive: 'KeyB',
}
export const BINDING_NAMES: Record<string, string> = {
  forward: 'Вперёд', back: 'Назад', left: 'Влево', right: 'Вправо', sprint: 'Бег', crouch: 'Приседание', jump: 'Прыжок',
  use: 'Взаимодействие', reload: 'Перезарядка', inventory: 'Инвентарь', character: 'Персонаж', map: 'Карта', journal: 'Журнал',
  menu: 'Быстрое меню', grab: 'Схватить объект', grenade: 'Бросить гранату', tactical: 'Тактический режим', aimpart: 'Часть тела (тактика)', holster: 'Убрать оружие', flash: 'Фонарь',
  skills: 'Навыки', factions: 'Фракции', archive: 'Архив',
}

export interface Settings {
  quality: Quality; fov: number; sens: number; sensAim: number; invertY: boolean; accel: boolean
  volMaster: number; volMusic: number; volSfx: number; volAmb: number; volVoice: number
  survival: 0 | 1 | 2; showMinimap: boolean; showCompass: boolean; showMarkers: boolean; showThreat: boolean; showFps: boolean
  autosave: boolean; bindings: Record<string, string>; shadows: boolean
  /** кап суммы, которую торговец может выплатить за ваши вещи (0 — без лимита) */
  traderCash: boolean
}

const loadSettings = (): Settings => {
  const def: Settings = {
    quality: 'medium', fov: 75, sens: 1, sensAim: 0.6, invertY: false, accel: false, volMaster: 0.8, volMusic: 0.7, volSfx: 0.8, volAmb: 0.7, volVoice: 0.8,
    survival: 1, showMinimap: true, showCompass: true, showMarkers: true, showThreat: true, showFps: false, autosave: true, bindings: { ...DEFAULT_BINDINGS }, shadows: true, traderCash: true,
  }
  try {
    const raw = localStorage.getItem('archon.settings')
    if (raw) {
      const p = JSON.parse(raw)
      return { ...def, ...p, bindings: { ...DEFAULT_BINDINGS, ...(p.bindings || {}) } }
    }
  } catch { /* ignore */ }
  return def
}

export const newCharacter = (): Character => ({
  name: 'Безымянный', gender: 'x', look: 0, archetype: 'custom', background: BACKGROUNDS[0].id,
  special: { ...ARCHETYPES[4].special }, invested: {}, tagged: [], level: 1, xp: 0, skillPoints: 0, perkPoints: 0, perks: [],
})

export interface DialogueState { npc: string; node: string; lastCheck?: string; /** история реплик текущего разговора */ history?: { name: string; text: string }[] }
export interface ShopState { id: string; npcName: string }

export interface GameState {
  screen: 'title' | 'create' | 'game'
  menu: TabId | null
  paused: boolean
  dialogue: DialogueState | null
  terminal: { id: string } | null
  shop: ShopState | null
  /** открыта доска работ */
  jobsOpen: boolean
  /** фон титульного экрана готов (3D-сцена собрана) */
  titleReady: boolean
  locked: boolean

  character: Character
  hp: number; stamina: number; ap: number; hunger: number; thirst: number; rad: number
  bleeding: boolean; infection: boolean
  inventory: Record<string, number>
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

let noteId = 1
export const useGame = create<GameState>((set, get) => ({
  screen: 'title', menu: null, paused: false, dialogue: null, terminal: null, shop: null, jobsOpen: false, locked: false, titleReady: false,
  character: newCharacter(),
  hp: 100, stamina: 100, ap: 8, hunger: 0, thirst: 0, rad: 0, bleeding: false, infection: false,
  inventory: {}, equipped: { weapon: 'fists', armor: null }, quick: Array(8).fill(null), mags: {}, cond: {}, money: 0,
  flags: {}, quests: {}, rep: { settlers: 0, cult: 0, machines: -10, raiders: 0 }, lore: [], discovered: [],
  companion: { id: 'kira', active: false, approval: 0, waiting: false, present: false },
  time: 9.5, economy: { energy: 0.25, food: 0, water: 0, metal: 0, electronics: 0, medical: 0 },
  settings: loadSettings(), notes: [], log: [], tactical: false, aiming: false, aimPart: 'torso', interactPrompt: null, target: null, pose: { x: 0, y: 0, z: 0, yaw: 0 }, radar: [], fps: 0, holdPrompt: null, intro: false, hudMsg: null, threat: 0, gameOver: false,
  hacked: {}, known: [], stats: { kills: 0, peaceful: 0, secrets: 0 },
  set: (p) => set(p),
  patch: (fn) => set(fn(get())),
  note: (text, kind = 'info') => {
    const id = noteId++
    set((s) => ({ notes: [...s.notes.slice(-5), { id, text, kind }], log: [...s.log.slice(-199), text] }))
    setTimeout(() => set((s) => ({ notes: s.notes.filter((n) => n.id !== id) })), 4800)
  },
}))

useGame.subscribe((s, p) => {
  if (s.settings !== p.settings) {
    try { localStorage.setItem('archon.settings', JSON.stringify(s.settings)) } catch { /* ignore */ }
  }
})

export const G = () => useGame.getState()
