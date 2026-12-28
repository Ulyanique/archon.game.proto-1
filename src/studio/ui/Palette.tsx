import { useMemo, useState } from 'react'
import { ACTIONS } from '../actions'
import { searchLibrary } from '../library/catalog'
import { openScene } from '../state/session'
import { setStudio, studio, useStudio } from '../state/store'
import { applyItem } from './Library'
import { viewport } from './viewport-ref'

interface Entry { id: string; label: string; group: string; keys?: string; run(): void }
/** Одна строка на всё: команды, библиотека, объекты и сцены. */
export function Palette() {
  const open = useStudio((state) => state.palette), [query, setQuery] = useState(''), [index, setIndex] = useState(0)
  const items = useMemo((): Entry[] => {
    if (!open) return []
    const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean), match = (text: string) => words.every((word) => text.toLowerCase().includes(word)), state = studio()
    const actions = ACTIONS.filter((item) => item.group && (item.when?.() ?? true) && match(`${item.label} ${item.group}`)).map((item): Entry => ({ ...item, run: item.run }))
    if (!words.length) return actions
    return [
      ...actions.slice(0, 12),
      ...searchLibrary(query, 'shapes').slice(0, 14).map((item): Entry => ({ id: item.id, label: item.name, group: item.material ? 'Назначить материал' : 'Добавить', run: () => void applyItem(item) })),
      ...(state.document?.objects ?? []).filter((item) => match(item.name)).slice(0, 12).map((item): Entry => ({ id: `object:${item.id}`, label: item.name, group: 'Объект', run: () => { setStudio({ selection: [item.id], panel: 'object', editing: null }); viewport()?.focus() } })),
      ...state.scenes.filter((item) => match(item.name)).slice(0, 8).map((item): Entry => ({ id: `scene:${item.id}`, label: item.name, group: 'Открыть сцену', run: () => void openScene(item.id) })),
    ]
  }, [open, query])
  if (!open) return null
  const close = () => { setQuery(''); setIndex(0); setStudio({ palette: false }) }, active = Math.min(index, items.length - 1), run = (item: Entry) => { close(); item.run() }
  return <div className="st-modal" onPointerDown={(event) => { if (event.target === event.currentTarget) close() }}>
    <div className="st-palette" role="dialog" aria-label="Поиск команд">
      <input autoFocus value={query} placeholder="Команда, форма, материал, объект, сцена" aria-label="Поиск" onChange={(event) => { setQuery(event.target.value); setIndex(0) }} onKeyDown={(event) => { event.stopPropagation(); if (event.key === 'Escape') close(); if (event.key === 'ArrowDown') { event.preventDefault(); setIndex(Math.min(items.length - 1, active + 1)) } if (event.key === 'ArrowUp') { event.preventDefault(); setIndex(Math.max(0, active - 1)) } if (event.key === 'Enter' && items[active]) run(items[active]) }} />
      <ul>{items.map((item, at) => <li key={item.id}><button type="button" data-active={at === active} ref={at === active ? (element) => element?.scrollIntoView({ block: 'nearest' }) : undefined} onPointerEnter={() => setIndex(at)} onClick={() => run(item)}><span>{item.label}</span><small>{item.group}</small>{item.keys && <kbd>{item.keys}</kbd>}</button></li>)}{!items.length && <li className="st-hint">Ничего не найдено</li>}</ul>
    </div>
  </div>
}
const MOUSE = [['Правая кнопка + WASD, Q, E', 'Полёт'], ['Колесо', 'Приблизить'], ['Средняя кнопка или Alt + левая', 'Вращение вокруг точки'], ['Shift + средняя кнопка', 'Сдвиг'], ['Shift + стрелка манипулятора', 'Копия при перетаскивании'], ['Двойной щелчок', 'Войти в группу, затем в сетку'], ['Shift + щелчок', 'Добавить к выделению'], ['Ctrl + щелчок по грани «Прямоугольником»', 'Контур на грани']] as const
export function Help() {
  const open = useStudio((state) => state.help)
  if (!open) return null
  const groups = [...new Set(ACTIONS.filter((item) => item.group && item.keys).map((item) => item.group))]
  return <div className="st-modal" onPointerDown={(event) => { if (event.target === event.currentTarget) setStudio({ help: false }) }}><div className="st-help" role="dialog" aria-label="Клавиши"><section><h2>Мышь</h2>{MOUSE.map(([keys, label]) => <p key={keys}><span>{label}</span><kbd>{keys}</kbd></p>)}</section>{groups.map((group) => <section key={group}><h2>{group}</h2>{ACTIONS.filter((item) => item.group === group && item.keys).map((item) => <p key={item.id}><span>{item.label}</span><kbd>{item.keys}</kbd></p>)}</section>)}</div></div>
}
