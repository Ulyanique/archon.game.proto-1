import { create } from 'zustand'
import { newCharacter } from './character'
import { loadSettings } from './settings'
import { type GameState } from './types'

export let noteId = 1

export const useGame = create<GameState>((set, get) => ({
  screen: 'title',
  menu: null,
  paused: false,
  dialogue: null,
  terminal: null,
  shop: null,
  jobsOpen: false,
  homeUi: null,
  locked: false,
  titleReady: false,
  character: newCharacter(),
  hp: 100,
  stamina: 100,
  ap: 8,
  hunger: 0,
  thirst: 0,
  rad: 0,
  bleeding: false,
  infection: false,
  inventory: {},
  stash: {},
  equipped: { weapon: 'fists', armor: null },
  quick: Array(8).fill(null),
  mags: {},
  cond: {},
  money: 0,
  flags: {},
  quests: {},
  rep: { settlers: 0, cult: 0, machines: -10, raiders: 0 },
  lore: [],
  discovered: [],
  companion: { id: 'kira', active: false, approval: 0, waiting: false, present: false },
  time: 9.5,
  economy: { energy: 0.25, food: 0, water: 0, metal: 0, electronics: 0, medical: 0 },
  settings: loadSettings(),
  notes: [],
  log: [],
  tactical: false,
  aiming: false,
  aimPart: 'torso',
  interactPrompt: null,
  target: null,
  pose: { x: 0, y: 0, z: 0, yaw: 0 },
  radar: [],
  fps: 0,
  holdPrompt: null,
  intro: false,
  hudMsg: null,
  threat: 0,
  gameOver: false,
  hacked: {},
  known: [],
  stats: { kills: 0, peaceful: 0, secrets: 0 },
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
    try {
      localStorage.setItem('archon.settings', JSON.stringify(s.settings))
    } catch {
      /* ignore */
    }
  }
})

export const G = () => useGame.getState()
