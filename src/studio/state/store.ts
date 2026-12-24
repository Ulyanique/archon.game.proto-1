import { produce, setAutoFreeze } from 'immer'
import { create } from 'zustand'
import type { SceneDocument } from '../../engine/scene/types'
import { DEFAULT_PROJECT, type ProjectDocument } from '../../project/types'

// Сетки содержат десятки тысяч точек: глубокая заморозка на каждую правку заметна глазом.
setAutoFreeze(false)

export type Tool = 'select' | 'move' | 'rotate' | 'scale' | 'wall' | 'opening' | 'push' | 'draw'
export type Element = 'vertex' | 'edge' | 'face'
export type GraphTarget = { type: 'material' | 'geometry' | 'logic'; id: string | null }
export type SaveState = 'saved' | 'draft' | 'saving' | 'error' | 'readonly'
export interface Toast { id: number; text: string; tone: 'info' | 'error' }
interface Entry { document: SceneDocument; selection: string[]; label: string; key?: string }

export interface StudioState {
  document: SceneDocument | null
  selection: string[]
  past: Entry[]
  future: Entry[]
  /** Последняя версия, записанная в проект. */
  saved: SceneDocument | null
  saveState: SaveState
  saveError: string | null
  scenes: { id: string; name: string }[]
  tool: Tool
  space: 'world' | 'local'
  snap: boolean
  openingKind: 'door' | 'window' | 'hole'
  /** Объект, чья сетка редактируется. */
  editing: string | null
  element: Element
  elements: string[]
  graph: GraphTarget | null
  panel: 'object' | 'world' | 'menu'
  library: boolean
  libraryTab: 'shapes' | 'materials' | 'lights' | 'actors' | 'game' | 'project'
  palette: boolean
  help: boolean
  play: 'idle' | 'loading' | 'playing'
  /** Кадр с игрой создан. Он не удаляется между запусками. */
  gameFrame: boolean
  project: ProjectDocument
  toasts: Toast[]
  hint: string
  status: { objects: number; triangles: number; calls: number }
}
export const useStudio = create<StudioState>(() => ({
  document: null, selection: [], past: [], future: [], saved: null, saveState: 'saved', saveError: null, scenes: [],
  tool: 'select', space: 'world', snap: true, openingKind: 'door', editing: null, element: 'face', elements: [], graph: null, panel: 'object',
  library: false, libraryTab: 'shapes', palette: false, help: false, play: 'idle', gameFrame: false, project: DEFAULT_PROJECT, toasts: [], hint: '', status: { objects: 0, triangles: 0, calls: 0 },
}))
export const studio = useStudio.getState
export const setStudio = useStudio.setState

const LIMIT = 200
export interface CommitOptions { selection?: string[]; /** Одинаковый ключ подряд складывается в один шаг отмены. */ key?: string }

/** Единственный путь изменения сцены: запись в историю и разделение неизменившихся частей. */
export function commit(label: string, document: SceneDocument, options: CommitOptions = {}) {
  const state = studio()
  if (!state.document || (document === state.document && !options.selection)) return
  if (document === state.document) return setStudio({ selection: options.selection! })
  const last = state.past[state.past.length - 1]
  const merge = !!options.key && last?.key === options.key && state.future.length === 0
  const past = merge ? state.past : [...state.past.slice(-LIMIT + 1), { document: state.document, selection: state.selection, label, ...(options.key ? { key: options.key } : {}) }]
  setStudio({ document, past, future: [], ...(options.selection ? { selection: options.selection } : {}) })
}
export function edit(label: string, recipe: (draft: SceneDocument) => void, options?: CommitOptions) {
  const { document } = studio()
  if (document) commit(label, produce(document, recipe), options)
}
/** Завершает склейку: следующее перетаскивание — отдельный шаг отмены. */
export const settle = () => { const { past } = studio(); const last = past[past.length - 1]; if (last?.key) setStudio({ past: [...past.slice(0, -1), { ...last, key: undefined }] }) }

function travel(from: 'past' | 'future', to: 'past' | 'future') {
  const state = studio(), entry = state[from][state[from].length - 1]
  if (!entry || !state.document) return
  const alive = new Set(entry.document.objects.map((item) => item.id))
  setStudio({
    [from]: state[from].slice(0, -1), [to]: [...state[to], { document: state.document, selection: state.selection, label: entry.label }],
    document: entry.document, selection: entry.selection.filter((id) => alive.has(id)), elements: [],
    editing: state.editing && alive.has(state.editing) ? state.editing : null,
  } as Partial<StudioState>)
}
export const undo = () => travel('past', 'future')
export const redo = () => travel('future', 'past')

let toastId = 0
export function toast(text: string, tone: Toast['tone'] = 'info') {
  const id = ++toastId
  setStudio((state) => ({ toasts: [...state.toasts.slice(-3), { id, text, tone }] }))
  setTimeout(() => setStudio((state) => ({ toasts: state.toasts.filter((item) => item.id !== id) })), tone === 'error' ? 7000 : 3200)
}
export const objectById = (document: SceneDocument | null, id: string | null | undefined) => (id ? document?.objects.find((item) => item.id === id) : undefined)
