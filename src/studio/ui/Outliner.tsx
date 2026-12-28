import { memo, useMemo, useRef, useState } from 'react'
import type { SceneObject } from '../../engine/scene/types'
import { edit, setStudio, studio, useStudio } from '../state/store'
import { decompose, worldMatrix } from '../state/transforms'
import { Icon } from './icons'
import { viewport } from './viewport-ref'

interface RowItem { object: SceneObject; depth: number; parent: boolean }
const ROW = 24

/** Перенос в группу сохраняет место объекта в мире. */
function reparent(ids: readonly string[], parent: string | null) {
  const { document } = studio()
  if (!document) return
  const byId = new Map(document.objects.map((item) => [item.id, item]))
  const inside = (id: string) => { for (let cursor = parent; cursor; cursor = byId.get(cursor)?.parent ?? null) if (cursor === id) return true; return false }
  const moved = ids.filter((id) => !inside(id) && (byId.get(id)?.parent ?? null) !== parent)
  if (!moved.length) return
  const inverse = parent ? worldMatrix(document, byId.get(parent)!).invert() : null
  const next = new Map(moved.map((id) => { const matrix = worldMatrix(document, byId.get(id)!); return [id, decompose(inverse ? matrix.premultiply(inverse) : matrix)] }))
  edit('Переместить в группу', (draft) => { for (const object of draft.objects) { const value = next.get(object.id); if (!value) continue; Object.assign(object, value); if (parent) object.parent = parent; else delete object.parent } })
}
const setFlag = (id: string, flag: 'hidden' | 'locked') => edit(flag === 'hidden' ? 'Видимость' : 'Блокировка', (draft) => { const object = draft.objects.find((item) => item.id === id)!; if (object[flag]) delete object[flag]; else object[flag] = true })

const Row = memo(function Row({ item, selected, closed, onToggle, onPick }: { item: RowItem; selected: boolean; closed: boolean; onToggle(id: string): void; onPick(id: string, event: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }): void }) {
  const { object, depth, parent } = item
  const [renaming, setRenaming] = useState(false)
  const rename = (name: string) => { setRenaming(false); if (name.trim() && name !== object.name) edit('Переименовать', (draft) => { draft.objects.find((other) => other.id === object.id)!.name = name.trim().slice(0, 160) }) }
  return (
    <div className="st-tree-row" role="treeitem" aria-selected={selected} aria-level={depth + 1} aria-expanded={parent ? !closed : undefined} data-hidden={object.hidden} style={{ paddingLeft: 6 + depth * 12 }} draggable={!renaming}
      onDragStart={(event) => { const { selection } = studio(); event.dataTransfer.setData('archon/objects', JSON.stringify(selection.includes(object.id) ? selection : [object.id])) }}
      onDragOver={(event) => { if (event.dataTransfer.types.includes('archon/objects')) { event.preventDefault(); event.stopPropagation() } }}
      onDrop={(event) => { const data = event.dataTransfer.getData('archon/objects'); if (!data) return; event.preventDefault(); event.stopPropagation(); reparent(JSON.parse(data) as string[], object.kind === 'group' ? object.id : object.parent ?? null) }}
      onClick={(event) => onPick(object.id, event)} onDoubleClick={() => viewport()?.focus()}>
      {parent ? <button type="button" className="st-tree-arrow" data-open={!closed} aria-label={closed ? 'Развернуть' : 'Свернуть'} onClick={(event) => { event.stopPropagation(); onToggle(object.id) }}><Icon name="chevron" size={9} /></button> : <span className="st-tree-arrow" />}
      <Icon name={object.kind} size={13} />
      {renaming ? <input autoFocus defaultValue={object.name} onClick={(event) => event.stopPropagation()} onBlur={(event) => rename(event.target.value)} onKeyDown={(event) => { event.stopPropagation(); if (event.key === 'Enter') event.currentTarget.blur(); if (event.key === 'Escape') setRenaming(false) }} /> : <span className="st-tree-name" onDoubleClick={(event) => { event.stopPropagation(); setRenaming(true) }}>{object.name}</span>}
      {object.logic?.nodes.length ? <Icon name="logic" size={11} /> : null}
      <button type="button" className="st-tree-flag" data-on={object.locked} aria-label={object.locked ? 'Разблокировать' : 'Заблокировать'} onClick={(event) => { event.stopPropagation(); setFlag(object.id, 'locked') }}><Icon name="lock" size={12} /></button>
      <button type="button" className="st-tree-flag" data-on={object.hidden} aria-label={object.hidden ? 'Показать' : 'Скрыть'} onClick={(event) => { event.stopPropagation(); setFlag(object.id, 'hidden') }}><Icon name={object.hidden ? 'hidden' : 'eye'} size={12} /></button>
    </div>
  )
})

/** Список объектов. Рисуются только видимые строки: тысячи объектов не замедляют студию. */
export function Outliner() {
  const objects = useStudio((state) => state.document?.objects), selection = useStudio((state) => state.selection)
  const [query, setQuery] = useState(''), [closed, setClosed] = useState<ReadonlySet<string>>(new Set()), [scroll, setScroll] = useState(0)
  const anchor = useRef<string | null>(null), box = useRef<HTMLDivElement>(null)
  const rows = useMemo(() => {
    const children = new Map<string, SceneObject[]>(), result: RowItem[] = []
    for (const object of objects ?? []) { const key = object.parent ?? ''; const list = children.get(key); if (list) list.push(object); else children.set(key, [object]) }
    const needle = query.trim().toLowerCase()
    if (needle) return (objects ?? []).filter((item) => `${item.name} ${item.id}`.toLowerCase().includes(needle)).map((object) => ({ object, depth: 0, parent: false }))
    const visit = (key: string, depth: number) => { for (const object of children.get(key) ?? []) { const parent = children.has(object.id); result.push({ object, depth, parent }); if (parent && !closed.has(object.id)) visit(object.id, depth + 1) } }
    visit('', 0)
    return result
  }, [objects, query, closed])
  const pick = (id: string, event: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }) => {
    const { selection } = studio()
    if (event.shiftKey && anchor.current) { const from = rows.findIndex((row) => row.object.id === anchor.current), to = rows.findIndex((row) => row.object.id === id); if (from >= 0) return setStudio({ selection: rows.slice(Math.min(from, to), Math.max(from, to) + 1).map((row) => row.object.id), panel: 'object' }) }
    anchor.current = id
    setStudio({ selection: event.ctrlKey || event.metaKey ? (selection.includes(id) ? selection.filter((item) => item !== id) : [...selection, id]) : [id], panel: 'object', editing: null, elements: [] })
  }
  const pickRef = useRef(pick)
  pickRef.current = pick
  const [handlers] = useState(() => ({ pick: (id: string, event: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }) => pickRef.current(id, event), toggle: (id: string) => setClosed((value) => { const next = new Set(value); if (next.has(id)) next.delete(id); else next.add(id); return next }) }))
  const height = box.current?.clientHeight ?? 800, first = Math.max(0, Math.floor(scroll / ROW) - 6), last = Math.min(rows.length, Math.ceil((scroll + height) / ROW) + 6), chosen = new Set(selection)
  return (
    <aside className="st-outliner">
      <label className="st-search"><Icon name="search" size={13} /><input value={query} placeholder="Объекты" aria-label="Поиск объектов" onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { event.stopPropagation(); if (event.key === 'Escape') { setQuery(''); event.currentTarget.blur() } }} /><span>{objects?.length ?? 0}</span></label>
      <div ref={box} className="st-tree" role="tree" aria-label="Объекты сцены" onScroll={(event) => setScroll(event.currentTarget.scrollTop)} onDragOver={(event) => { if (event.dataTransfer.types.includes('archon/objects')) event.preventDefault() }} onDrop={(event) => { const data = event.dataTransfer.getData('archon/objects'); if (data) reparent(JSON.parse(data) as string[], null) }}>
        <div style={{ height: rows.length * ROW, position: 'relative' }}><div style={{ position: 'absolute', inset: `${first * ROW}px 0 auto` }}>{rows.slice(first, last).map((item) => <Row key={item.object.id} item={item} selected={chosen.has(item.object.id)} closed={closed.has(item.object.id)} onToggle={handlers.toggle} onPick={handlers.pick} />)}</div></div>
      </div>
    </aside>
  )
}
