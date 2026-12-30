import { useEffect, useMemo, useRef, useState } from 'react'
import { MODEL_EXTENSIONS } from '../import/formats'
import { LIBRARY_TABS, libraryItem, searchLibrary, type LibraryItem } from '../library/catalog'
import { assignMaterial, createMaterial } from '../state/commands'
import { baseObject } from '../../engine/scene/create'
import { loadModelAsset } from '../../project/models'
import { setStudio, studio, toast, useStudio } from '../state/store'
import { IconButton } from './fields'
import { Icon, type IconName } from './icons'
import { Thumb } from './Thumb'
import { viewport } from './viewport-ref'

type Pointer = { clientX: number; clientY: number }
/** Материал ложится на грань под курсором, остальное ставится на поверхность. */
export async function applyItem(item: LibraryItem, pointer?: Pointer) {
  const live = viewport()
  if (!live) return
  if (item.material) {
    const target = pointer ? live.slotAt(pointer) : null
    if (target) { assignMaterial([target.id], item.material, target.slot); return setStudio({ selection: [target.id] }) }
    if (pointer) return toast('Перетащите материал на объект')
    return assignMaterial(studio().selection, item.material)
  }
  const made = await item.make?.()
  if (made) { live.place(made, pointer); if (studio().tool === 'select') setStudio({ tool: 'move' }) }
}
export async function importFiles(files: readonly File[], pointer?: Pointer) {
  const { importModel } = await import('../import/import-model')
  const object = await importModel(files)
  if (object) viewport()?.place(object, pointer)
}
const iconOf = (item: LibraryItem): IconName => (item.id.startsWith('sound') ? 'sound' : item.id.endsWith('spawn') ? 'spawn' : item.id.endsWith('group') ? 'group' : 'model')

export function Library() {
  const tab = useStudio((state) => state.libraryTab), assets = useStudio((state) => state.document?.assets)
  const [query, setQuery] = useState(''), search = useRef<HTMLInputElement>(null), picker = useRef<HTMLInputElement>(null)
  useEffect(() => search.current?.focus(), [])
  const models = useMemo((): LibraryItem[] => (assets ?? []).map((asset) => {
    const caption = [asset.source && `${asset.source}`, asset.license && `лицензия: ${asset.license}`].filter(Boolean).join(' · ') || undefined
    return { id: `asset:${asset.id}`, tab: 'project', name: asset.name, caption, preview: { load: () => loadModelAsset(asset.id) }, make: () => ({ object: { ...baseObject('', asset.name.slice(0, 80), 'model'), asset: asset.id, body: 'static' } }) }
  }), [assets])
  const items = useMemo(() => (tab === 'project' && !query ? models : searchLibrary(query, tab)), [query, tab, models])
  return (
    <section className="st-library" aria-label="Библиотека">
      <header>
        <label className="st-search"><Icon name="search" size={13} /><input ref={search} value={query} placeholder="Найти в библиотеке" aria-label="Поиск в библиотеке" onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { event.stopPropagation(); if (event.key === 'Escape') setStudio({ library: false }); if (event.key === 'Enter' && items[0]) void applyItem(items[0]) }} /></label>
        <nav>{LIBRARY_TABS.map((item) => <button key={item.id} type="button" aria-pressed={!query && item.id === tab} onClick={() => { setQuery(''); setStudio({ libraryTab: item.id }) }}>{item.name}</button>)}</nav>
        {tab === 'materials' && <button type="button" className="st-link" onClick={() => setStudio({ graph: { type: 'material', id: createMaterial() } })}>Новый материал</button>}
        <button type="button" className="st-link" title={MODEL_EXTENSIONS.map((item) => `.${item}`).join(' ')} onClick={() => picker.current?.click()}>Импорт модели</button>
        <input ref={picker} type="file" hidden multiple onChange={(event) => { const files = [...(event.target.files ?? [])]; event.target.value = ''; if (files.length) void importFiles(files) }} />
        <IconButton icon="close" size={13} label="Закрыть" keys="Space" onClick={() => setStudio({ library: false })} />
      </header>
      <div className="st-cards">
        {items.map((item) => <button key={item.id} type="button" className="st-card" draggable title={item.caption ? `${item.name} · ${item.caption}` : item.group ? `${item.group} · ${item.name}` : item.name} onDragStart={(event) => { event.dataTransfer.setData('archon/library', item.id); dragged = item }} onDragEnd={() => { dragged = null }} onClick={() => void applyItem(item)}><Thumb preview={item.preview} icon={iconOf(item)} /><span className="st-card-name">{item.name}</span>{item.caption && <span className="st-card-note">{item.caption}</span>}</button>)}
        {!items.length && <p className="st-hint">{tab === 'project' && !query ? `Перетащите файл в окно: ${MODEL_EXTENSIONS.join(', ')}. Модель сохранится в проекте как GLB.` : 'Ничего не найдено'}</p>}
      </div>
    </section>
  )
}
let dragged: LibraryItem | null = null
/** Приём перетаскивания во вьюпорт: карточки библиотеки и файлы с диска. */
export function acceptDrop(event: { dataTransfer: DataTransfer } & Pointer) {
  const pointer = { clientX: event.clientX, clientY: event.clientY }, files = [...event.dataTransfer.files]
  if (files.length) return void importFiles(files, pointer)
  const item = dragged ?? libraryItem(event.dataTransfer.getData('archon/library'))
  dragged = null
  if (item) void applyItem(item, pointer)
}
