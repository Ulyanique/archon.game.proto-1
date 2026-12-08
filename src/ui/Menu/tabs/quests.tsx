import { useState } from 'react'
import { useGame } from '../../../game/store'
import { QUESTS } from '../../../game/story'
import { Tag, Title } from '../../kit'

export function QuestsTab() {
  const quests = useGame((s) => s.quests)
  const ids = Object.keys(quests)
  const [sel, setSel] = useState<string | null>(ids[0] ?? null)
  const q = sel ? quests[sel] : null
  const def = sel ? QUESTS[sel] : null
  return (
    <div className="grid grid-cols-[300px_1fr] gap-4 h-full">
      <div className="overflow-y-auto border-r border-amber-700/20 pr-2">
        <Title>Журнал заданий</Title>
        {!ids.length && <div className="text-xs text-stone-500">Заданий пока нет. Поговорите с жителями «Приёмной-9».</div>}
        {ids.map((id) => (
          <div key={id} onClick={() => setSel(id)} className={`row p-2 cursor-pointer ${sel === id ? 'sel' : ''}`}>
            <div className="text-sm">{QUESTS[id].title}</div>
            <div className="flex gap-1 mt-0.5">
              <Tag tone="gray">{QUESTS[id].cat}</Tag>
              {quests[id].status === 'done' ? (
                <Tag tone="green">Выполнено</Tag>
              ) : quests[id].status === 'failed' ? (
                <Tag tone="red">Провалено</Tag>
              ) : (
                <Tag>Активно</Tag>
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="overflow-y-auto">
        {q && def ? (
          <>
            <div className="text-2xl text-amber-200">{def.title}</div>
            <div className="text-xs text-stone-500 mb-3">{def.cat}</div>
            <div className="text-sm text-stone-300 leading-relaxed mb-4">{def.desc}</div>
            {q.status === 'active' && (
              <div className="border border-amber-600/40 bg-amber-500/5 p-3 mb-4">
                <div className="panel-t mb-1">Текущая цель</div>
                <div className="text-sm">{def.stages[q.stage]}</div>
              </div>
            )}
            {q.outcome && (
              <div className="border border-green-600/40 bg-green-500/5 p-3 mb-4">
                <div className="panel-t mb-1" style={{ color: '#6fa86a' }}>
                  Исход
                </div>
                <div className="text-sm">{def.outcomes?.[q.outcome]}</div>
              </div>
            )}
            <div className="panel-t mb-1">История</div>
            {q.log.map((l, i) => (
              <div key={i} className="text-xs text-stone-400 border-l border-stone-700 pl-2 mb-1.5">
                {l}
              </div>
            ))}
          </>
        ) : (
          <div className="text-stone-500 text-sm">Выберите задание</div>
        )}
      </div>
    </div>
  )
}
