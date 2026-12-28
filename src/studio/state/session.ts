import { createScene, uniqueId, type SceneTemplate } from '../../engine/scene/create'
import { sceneProblem } from '../../engine/scene/validate'
import type { SceneDocument } from '../../engine/scene/types'
import { projectStorage } from '../../project/storage'
import type { ProjectDocument } from '../../project/types'
import { setStudio, studio, toast, useStudio } from './store'

const LAST = 'archon.studio.scene.v1', AUTOSAVE_MS = 700
const message = (error: unknown) => (error instanceof Error ? error.message : String(error))
const remember = (id: string) => { try { localStorage.setItem(LAST, id) } catch { /* без памяти о последней сцене студия всё равно работает */ } }

const LETTERS: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' }
export const fileId = (name: string) => [...name.toLowerCase()].map((letter) => LETTERS[letter] ?? letter).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'scene'

function show(document: SceneDocument, saved: SceneDocument | null) {
  remember(document.id)
  setStudio({ document, saved, selection: [], past: [], future: [], editing: null, elements: [], graph: null, saveState: document === saved ? 'saved' : 'draft', saveError: null })
}
export const refreshScenes = async () => { try { setStudio({ scenes: await projectStorage.scenes() }) } catch (error) { toast(message(error), 'error') } }

export async function openScene(id: string): Promise<boolean> {
  await flushDraft()
  try {
    const [saved, draft] = await Promise.all([projectStorage.scene(id), projectStorage.draft(id)])
    if (draft) { show(draft.document, saved); toast('Восстановлены несохранённые изменения') } else if (saved) show(saved, saved)
    else return false
    return true
  } catch (error) { toast(message(error), 'error'); return false }
}
export async function newScene(name: string, template: SceneTemplate) {
  await flushDraft()
  const used = new Set(studio().scenes.map((item) => item.id))
  const document = createScene(uniqueId(fileId(name), used), name.trim() || 'Новая сцена', template)
  show(document, null)
  await saveScene()
}
export async function saveScene(): Promise<boolean> {
  const { document, saveState } = studio()
  if (!document || saveState === 'saving') return false
  setStudio({ saveState: 'saving', saveError: null })
  try {
    await projectStorage.saveScene(document)
    // Пока шла запись, сцену могли изменить: такие правки остаются черновиком.
    const unchanged = studio().document === document
    if (unchanged) await projectStorage.discardDraft(document.id)
    setStudio({ saved: document, saveState: unchanged ? 'saved' : 'draft' })
    await refreshScenes()
    return true
  } catch (error) { setStudio({ saveState: 'error', saveError: message(error) }); toast(`Не сохранено: ${message(error)}`, 'error'); return false }
}
export async function revertScene() {
  const { document } = studio()
  if (!document) return
  await projectStorage.discardDraft(document.id)
  const saved = await projectStorage.scene(document.id)
  if (saved) { show(saved, saved); toast('Возвращена сохранённая версия') }
}
export async function duplicateScene() {
  const { document, scenes } = studio()
  if (!document) return
  const name = `${document.name} — копия`
  show({ ...document, id: uniqueId(fileId(name), new Set(scenes.map((item) => item.id))), name }, null)
  await saveScene()
}
export async function deleteScene(id: string) {
  try { await projectStorage.removeScene(id) } catch (error) { return toast(message(error), 'error') }
  await refreshScenes()
  if (studio().document?.id === id) { const next = studio().scenes[0]; if (!next || !(await openScene(next.id))) await newScene('Новая сцена', 'empty') }
}
export async function importSceneFile(file: File) {
  try {
    const value: unknown = JSON.parse(await file.text()), problem = sceneProblem(value)
    if (problem) throw new Error(problem)
    await flushDraft()
    const source = value as SceneDocument
    show({ ...source, id: uniqueId(source.id, new Set(studio().scenes.map((item) => item.id))) }, null)
    await saveScene()
  } catch (error) { toast(`Сцена не открыта: ${message(error)}`, 'error') }
}

let timer: ReturnType<typeof setTimeout> | null = null
/** Черновик пишется локально после каждой правки: закрытая вкладка не теряет работу. */
export async function flushDraft() {
  if (timer) { clearTimeout(timer); timer = null }
  const { document, saved } = studio()
  if (!document || document === saved) return
  try { await projectStorage.saveDraft(document) } catch (error) { setStudio({ saveState: 'error', saveError: `Черновик не записан: ${message(error)}` }) }
}
function startAutosave(): () => void {
  const unsubscribe = useStudio.subscribe((state, previous) => {
    if (state.document === previous.document || !state.document) return
    if (state.document === state.saved) { if (timer) clearTimeout(timer); timer = null; void projectStorage.discardDraft(state.document.id); if (state.saveState !== 'saved') setStudio({ saveState: 'saved' }); return }
    if (state.saveState === 'saved') setStudio({ saveState: 'draft' })
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => void flushDraft(), AUTOSAVE_MS)
  })
  const flush = () => void flushDraft()
  const hidden = () => { if (document.visibilityState === 'hidden') flush() }
  window.addEventListener('pagehide', flush)
  document.addEventListener('visibilitychange', hidden)
  return () => { unsubscribe(); window.removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', hidden) }
}

export async function saveProject(project: ProjectDocument) {
  setStudio({ project })
  try { await projectStorage.saveProject(project); window.parent.postMessage({ channel: 'archon-project-changed' }, window.location.origin) } catch (error) { toast(`Меню не сохранено: ${message(error)}`, 'error') }
}
export async function startSession(): Promise<() => void> {
  await refreshScenes()
  void projectStorage.project().then((project) => setStudio({ project })).catch((error) => toast(message(error), 'error'))
  const wanted = new URLSearchParams(location.search).get('scene') ?? (() => { try { return localStorage.getItem(LAST) } catch { return null } })()
  const first = wanted ?? studio().scenes[0]?.id
  if (!first || !(await openScene(first))) {
    const fallback = studio().scenes.find((item) => item.id !== first)
    if (!fallback || !(await openScene(fallback.id))) await newScene('Застава', 'outpost')
  }
  return startAutosave()
}
