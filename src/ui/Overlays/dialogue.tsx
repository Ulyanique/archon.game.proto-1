import { useEffect, useRef } from 'react'
import { engine } from '../../engine/engine'
import { choiceViews, chooseDialogue, closeDialogue, currentNode, nodeText } from '../../game/logic'
import { useGame } from '../../game/store'
import { NPCS } from '../../game/story'
import { useFocusTrap } from '../hooks/useFocusTrap'

// ───────────────────────── Диалог ─────────────────────────
export function DialogueUI() {
  const dlg = useGame((s) => s.dialogue)
  useGame((s) => s.flags)
  useGame((s) => s.inventory)
  useGame((s) => s.money)
  const node = currentNode()
  const views = choiceViews()
  const hist = dlg?.history ?? []
  const card = useRef<HTMLDivElement>(null)
  // Сразу на первую реплику, а не на свёрнутую «Историю разговора»
  useFocusTrap(card, true, '.row')
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const n = +e.key
      if (n >= 1 && n <= views.length) {
        const v = views[n - 1]
        if (!v.disabled) chooseDialogue(v.idx)
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  })
  if (!dlg || !node) return null
  const npc = NPCS[dlg.npc]
  const name = node.who ?? dlg.displayName ?? npc?.name ?? dlg.npc
  return (
    <div ref={card} className="fixed inset-x-0 bottom-0 flex justify-center pointer-events-auto p-4 bg-gradient-to-t from-black/90 via-black/50 to-transparent pt-24">
      <div className="panel w-full max-w-4xl p-4">
        <div className="flex items-baseline gap-3 mb-2">
          <div className="text-xl text-amber-300">{name}</div>
          {(dlg.displayRole || npc?.role) && <div className="text-xs text-stone-500 uppercase tracking-widest">{dlg.displayRole ?? npc?.role}</div>}
        </div>
        {dlg.lastCheck && <div className="text-[11px] text-sky-300 mb-1 font-mono">{dlg.lastCheck}</div>}
        {hist.length > 0 && (
          <details className="mb-2 text-[11px] text-stone-400">
            <summary className="cursor-pointer select-none text-stone-500 hover:text-amber-400">
              История разговора ({Math.floor(hist.length / 2)})
            </summary>
            <div className="max-h-28 overflow-y-auto mt-1 space-y-0.5 border-l border-stone-700 pl-2">
              {hist.map((h, i) => (
                <div key={i}>
                  <span className={h.name === 'Вы' ? 'text-green-400/80' : 'text-amber-500/80'}>{h.name}: </span>
                  {h.text}
                </div>
              ))}
            </div>
          </details>
        )}
        <div className="text-[15px] leading-relaxed text-stone-200 mb-3 min-h-[60px]">{nodeText(node)}</div>
        <div className="space-y-1">
          {views.map((v, i) => (
            <button
              key={v.idx}
              disabled={v.disabled}
              onClick={() => chooseDialogue(v.idx)}
              className={`row w-full text-left px-3 py-1.5 text-sm border border-transparent hover:border-amber-600/40 disabled:opacity-40 ${v.choice.cls === 'lie' ? 'text-violet-300' : v.choice.cls === 'threat' ? 'text-red-300' : v.choice.cls === 'tech' ? 'text-sky-300' : v.choice.cls === 'bribe' ? 'text-yellow-300' : v.choice.cls === 'speech' ? 'text-green-300' : 'text-stone-200'}`}
            >
              <span className="text-amber-500 mr-2">{i + 1}.</span>
              {v.label}
              {v.tag && <span className="ml-2 text-[10px] text-amber-400/80 border border-amber-700/50 px-1">[{v.tag}]</span>}
              {v.req && <span className="ml-2 text-[10px] text-stone-500">нужно: {v.req}</span>}
            </button>
          ))}
        </div>
        <div className="text-[10px] text-stone-600 mt-2 flex justify-between">
          <span>Цифры — выбор реплики · Esc — прервать</span>
          <button
            className="underline"
            onClick={() => {
              closeDialogue()
              engine.lock()
            }}
          >
            Закончить разговор
          </button>
        </div>
      </div>
    </div>
  )
}
