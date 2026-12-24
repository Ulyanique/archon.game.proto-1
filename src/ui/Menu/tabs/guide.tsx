import { useState } from 'react'
import { findGuide, guideLine } from '../../../game/guide'
import { useGame } from '../../../game/store'
import { Title } from '../../kit'

/** Полевой справочник: всё, что раньше объясняли всплывающие окна, можно перечитать в любой момент. */
export function GuideTab() {
  const bindings = useGame((s) => s.settings.bindings)
  const [query, setQuery] = useState(''), [chosen, setChosen] = useState('move')
  const pages = findGuide(query), page = pages.find((item) => item.id === chosen) ?? pages[0]
  return (
    <div className="grid grid-cols-[230px_1fr] gap-4 h-full">
      <div className="overflow-y-auto border-r border-amber-700/20 pr-2">
        <Title>Справочник</Title>
        <input
          className="w-full bg-black/40 border border-stone-700 px-2 py-1 mb-2 text-sm text-stone-200"
          value={query}
          placeholder="Буря, фонарь, катер…"
          aria-label="Поиск в справочнике"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => { if (event.key !== 'Escape') event.stopPropagation() }}
        />
        {pages.map((item) => (
          <button key={item.id} type="button" aria-pressed={item.id === page?.id} onClick={() => setChosen(item.id)} className={`row block w-full text-left p-2 text-sm cursor-pointer ${item.id === page?.id ? 'sel' : ''}`}>
            {item.title}
          </button>
        ))}
        {!pages.length && <div className="text-xs text-stone-500 p-2">Такой страницы нет</div>}
      </div>
      <div className="overflow-y-auto">
        {page && (
          <>
            <div className="text-2xl text-amber-200 mb-3">{page.title}</div>
            <ul className="max-w-2xl space-y-2">
              {page.lines.map((line) => (
                <li key={line} className="text-sm text-stone-300 leading-relaxed border-l border-amber-700/40 pl-3">{guideLine(line, bindings)}</li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}
