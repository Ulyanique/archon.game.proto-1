import { useState } from 'react'
import { SCENE_EXAMPLES } from '../../engine/scene/create'

/** Примеры открываются копией: их можно ломать, оригинал собирается кодом заново. */
export function ExampleGallery({ onOpen }: { onOpen(id: string, name: string): void }) {
  const [query, setQuery] = useState('')
  const needle = query.trim().toLocaleLowerCase('ru')
  const found = SCENE_EXAMPLES.filter((item) => !needle || [item.name, item.hint, ...item.shows].some((text) => text.toLocaleLowerCase('ru').includes(needle)))
  return <>
    <input className="st-text" value={query} placeholder="Вода, сигналы, лифт…" aria-label="Поиск примера" onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key !== 'Escape') event.stopPropagation() }} />
    <div className="st-templates">
      {found.map((item) => <button key={item.id} type="button" onClick={() => onOpen(item.id, item.name)}><b>{item.name}</b><span>{item.hint}</span><i>{item.shows.join(' · ')}</i></button>)}
      {!found.length && <p className="st-empty">Такого примера нет</p>}
    </div>
  </>
}
