import { convertToMesh, duplicateObjects, groupObjects, openLogic, patchObjects, removeObjects, ungroupObjects } from './state/commands'
import { copyObjects, pasteObjects } from './state/clipboard'
import { forgetOperation, MESH_OPERATIONS, runOperation } from './state/mesh-ops'
import { duplicateScene, revertScene, saveScene } from './state/session'
import { objectById, redo, setStudio, studio, toast, undo, type Tool } from './state/store'
import { play, stop } from './play/controller'
import { viewport } from './ui/viewport-ref'
import * as THREE from 'three'

export interface Action { id: string; label: string; group: string; keys?: string; when?: () => boolean; run(): void }
const chosen = () => studio().selection.length > 0 && !studio().editing
const editing = () => !!studio().editing
const single = () => objectById(studio().document, studio().selection[0])
const tool = (id: Tool, label: string, keys: string): Action => ({ id: `tool.${id}`, label, group: 'Инструменты', keys, run: () => { if (['wall', 'opening', 'push', 'draw'].includes(id)) leaveMesh(); setStudio({ tool: id }) } })
const view = (id: string, label: string, keys: string, direction: [number, number, number]): Action => ({ id: `view.${id}`, label, group: 'Вид', keys, run: () => viewport()?.navigation.look(new THREE.Vector3(...direction)) })

export function leaveMesh() { forgetOperation(); if (studio().editing) setStudio({ editing: null, elements: [] }) }
export function enterMesh() {
  const object = single()
  if (!object) return toast('Выберите объект')
  if (object.kind === 'procedural') { setStudio({ graph: { type: 'geometry', id: object.id } }); return }
  if (object.kind === 'model') { void import('./import/import-model').then(({ makeModelEditable }) => makeModelEditable(object.id)).then(() => { if (objectById(studio().document, object.id)?.kind === 'mesh') setStudio({ editing: object.id, elements: [], tool: 'move' }) }); return }
  if (!convertToMesh(object.id)) return toast('У этого объекта нет сетки')
  setStudio({ editing: object.id, elements: [], tool: 'move', panel: 'object' })
}

/** Все действия студии в одном списке: из него строятся клавиши, палитра команд и справка. */
export const ACTIONS: readonly Action[] = [
  tool('select', 'Выбор', 'Q'), tool('move', 'Перемещение', 'W'), tool('rotate', 'Поворот', 'E'), tool('scale', 'Масштаб', 'R'),
  tool('draw', 'Прямоугольник', 'T'), tool('push', 'Тяни-толкай', 'P'), tool('wall', 'Стена', 'L'), tool('opening', 'Дверь, окно, проём', 'O'),
  { id: 'edit.undo', label: 'Отменить', group: 'Правка', keys: 'Ctrl+Z', run: undo },
  { id: 'edit.redo', label: 'Повторить', group: 'Правка', keys: 'Ctrl+Shift+Z', run: redo },
  { id: 'edit.redo2', label: 'Повторить', group: '', keys: 'Ctrl+Y', run: redo },
  { id: 'edit.copy', label: 'Копировать', group: 'Правка', keys: 'Ctrl+C', when: chosen, run: () => { const count = copyObjects(); if (count) toast(`Скопировано объектов: ${count}`) } },
  { id: 'edit.cut', label: 'Вырезать', group: 'Правка', keys: 'Ctrl+X', when: chosen, run: () => { if (copyObjects()) removeObjects(studio().selection) } },
  { id: 'edit.paste', label: 'Вставить', group: 'Правка', keys: 'Ctrl+V', run: pasteObjects },
  { id: 'edit.duplicate', label: 'Дублировать', group: 'Правка', keys: 'Ctrl+D', when: chosen, run: () => { duplicateObjects(studio().selection) } },
  { id: 'edit.delete', label: 'Удалить', group: 'Правка', keys: 'Delete', run: () => (editing() ? runOperation('delete') : removeObjects(studio().selection)) },
  { id: 'edit.all', label: 'Выбрать всё', group: 'Правка', keys: 'Ctrl+A', run: () => { if (editing()) return viewport()?.mesh.selectAll(); setStudio({ selection: studio().document?.objects.filter((item) => !item.parent && !item.locked && !item.hidden).map((item) => item.id) ?? [] }) } },
  { id: 'edit.group', label: 'Сгруппировать', group: 'Правка', keys: 'Ctrl+G', when: chosen, run: () => groupObjects(studio().selection) },
  { id: 'edit.ungroup', label: 'Разгруппировать', group: 'Правка', keys: 'Ctrl+Shift+G', when: chosen, run: () => ungroupObjects(studio().selection) },
  { id: 'edit.drop', label: 'Поставить на поверхность', group: 'Правка', keys: 'End', when: chosen, run: () => viewport()?.drop(studio().selection) },
  { id: 'edit.hide', label: 'Скрыть или показать', group: 'Правка', keys: 'H', when: chosen, run: () => { const hidden = !single()?.hidden; patchObjects(studio().selection, hidden ? 'Скрыть' : 'Показать', (object) => { if (hidden) object.hidden = true; else delete object.hidden }) } },
  { id: 'edit.mesh', label: 'Правка сетки', group: 'Правка', keys: 'Tab', run: () => (editing() ? leaveMesh() : enterMesh()) },
  { id: 'edit.logic', label: 'Логика объекта', group: 'Узлы', when: chosen, run: () => openLogic(studio().selection[0]) },
  { id: 'graph.level', label: 'Логика уровня', group: 'Узлы', run: () => openLogic(null) },
  { id: 'snap', label: 'Привязка к шагу', group: 'Инструменты', keys: 'G', run: () => setStudio({ snap: !studio().snap }) },
  { id: 'space', label: 'Мировые или локальные оси', group: 'Инструменты', keys: 'X', run: () => setStudio({ space: studio().space === 'world' ? 'local' : 'world' }) },
  { id: 'view.focus', label: 'Показать выбранное', group: 'Вид', keys: 'F', run: () => viewport()?.focus() },
  view('top', 'Сверху', '7', [0, 1, 0.001]), view('front', 'Спереди', '8', [0, 0, 1]), view('side', 'Сбоку', '9', [1, 0, 0]), view('free', 'Перспектива', '0', [0.6, 0.45, 1]),
  { id: 'panel.library', label: 'Библиотека', group: 'Панели', keys: 'Space', run: () => setStudio({ library: !studio().library }) },
  { id: 'panel.world', label: 'Свет, время и звук мира', group: 'Панели', run: () => setStudio({ panel: 'world' }) },
  { id: 'panel.menu', label: 'Главное меню игры', group: 'Панели', run: () => setStudio({ panel: 'menu' }) },
  { id: 'panel.palette', label: 'Поиск команд', group: 'Панели', keys: 'Ctrl+K', run: () => setStudio({ palette: true }) },
  { id: 'panel.help', label: 'Клавиши', group: 'Панели', keys: 'F1', run: () => setStudio({ help: true }) },
  { id: 'scene.play', label: 'Играть', group: 'Сцена', keys: 'F5', run: () => void play() },
  { id: 'scene.stop', label: 'Остановить игру', group: 'Сцена', keys: 'F8', when: () => studio().play !== 'idle', run: stop },
  { id: 'scene.save', label: 'Сохранить', group: 'Сцена', keys: 'Ctrl+S', run: () => void saveScene() },
  { id: 'scene.revert', label: 'Вернуть сохранённую версию', group: 'Сцена', run: () => void revertScene() },
  { id: 'scene.copy', label: 'Сохранить как копию', group: 'Сцена', run: () => void duplicateScene() },
  { id: 'element.vertex', label: 'Вершины', group: 'Сетка', keys: '1', when: editing, run: () => setStudio({ element: 'vertex', elements: [] }) },
  { id: 'element.edge', label: 'Рёбра', group: 'Сетка', keys: '2', when: editing, run: () => setStudio({ element: 'edge', elements: [] }) },
  { id: 'element.face', label: 'Грани', group: 'Сетка', keys: '3', when: editing, run: () => setStudio({ element: 'face', elements: [] }) },
  ...MESH_OPERATIONS.map((item): Action => ({ id: `mesh.${item.id}`, label: item.label, group: 'Сетка', ...(item.key && item.key !== 'Del' ? { keys: item.key } : {}), when: editing, run: () => runOperation(item.id) })),
]
const CODES: Record<string, string> = { Delete: 'Delete', Backspace: 'Delete', Space: 'Space', Tab: 'Tab', End: 'End' }
function chord(event: KeyboardEvent): string {
  // Физические клавиши: сочетания работают при любой раскладке.
  const key = CODES[event.code] ?? event.code.replace(/^(Key|Digit|Numpad)/, '')
  return `${event.ctrlKey || event.metaKey ? 'Ctrl+' : ''}${event.altKey ? 'Alt+' : ''}${event.shiftKey ? 'Shift+' : ''}${key}`
}
export function handleKey(event: KeyboardEvent): boolean {
  const pressed = chord(event)
  // В правке сетки её операции важнее общих: E выдавливает, а не включает поворот.
  const ordered = editing() ? [...ACTIONS].sort((a, b) => Number(b.group === 'Сетка') - Number(a.group === 'Сетка')) : ACTIONS
  const action = ordered.find((item) => item.keys === pressed && (item.when?.() ?? true))
  if (action) { if (!(event.repeat && !action.id.startsWith('edit.undo') && !action.id.startsWith('edit.redo'))) action.run(); return true }
  // Известное сочетание без подходящего состояния не отдаём браузеру: Ctrl+D не добавит закладку.
  return ACTIONS.some((item) => item.keys === pressed && pressed.startsWith('Ctrl'))
}
