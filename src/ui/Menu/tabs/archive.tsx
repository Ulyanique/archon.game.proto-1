import { useState } from 'react'
import { useGame } from '../../../game/store'
import { LORE } from '../../../game/story'
import { Title } from '../../kit'

export function ArchiveTab() {
  const lore = useGame((s) => s.lore)
  const [sel, setSel] = useState(lore[0])
  return (
    <div className="grid grid-cols-[260px_1fr] gap-4 h-full">
      <div className="overflow-y-auto border-r border-amber-700/20">
        <Title>Архив</Title>
        {lore.map((id) => (
          <div key={id} onClick={() => setSel(id)} className={`row p-2 text-sm cursor-pointer ${sel === id ? 'sel' : ''}`}>
            {LORE[id].title}
          </div>
        ))}
        <div className="text-[10px] text-stone-600 p-2">
          Открыто записей: {lore.length}/{Object.keys(LORE).length}
        </div>
      </div>
      <div className="overflow-y-auto">
        {sel && LORE[sel] && (
          <>
            <div className="text-2xl text-amber-200 mb-3">{LORE[sel].title}</div>
            <div className="text-sm text-stone-300 leading-relaxed max-w-2xl">{LORE[sel].text}</div>
          </>
        )}
      </div>
    </div>
  )
}
