import { useState } from 'react'
import { engine } from '../../engine/engine'
import { applyEffects, extraSkill, setFlag, skillNow } from '../../game/logic'
import { rollCheck, SKILLS } from '../../game/rules'
import { useGame } from '../../game/store'
import { type TermDef, type TermEntry } from '../../game/story'
import { getTerm, HackGame } from './hacking'

export function TerminalUI() {
  const id = useGame((s) => s.terminal!.id)
  const hacked = useGame((s) => s.hacked)
  const s = useGame()
  const def = getTerm(id)
  const [sel, setSel] = useState<string | null>(def.entries[0]?.id ?? null)
  const needHack = def.hack && !hacked[id]
  const entry = def.entries.find((e) => e.id === sel)
  const unlocked = (e: TermEntry) =>
    !e.need || skillNow(e.need[0]) >= e.need[1] || skillNow('science') >= e.need[1] + 10 || skillNow('hacking') >= e.need[1] + 10
  const open = (e: TermEntry) => {
    setSel(e.id)
    if (unlocked(e) && e.eff && !s.flags['read:' + id + ':' + e.id]) {
      setFlag('read:' + id + ':' + e.id, true)
      applyEffects(e.eff)
    }
  }
  const runAction = (a: NonNullable<TermDef['actions']>[number]) => {
    if (a.check) {
      const r = rollCheck(s.character, a.check.skill, a.check.diff, extraSkill(a.check.skill))
      s.note(
        `${SKILLS.find((k) => k.id === a.check!.skill)!.name} (${a.check.diff}): ${r.total} — ${r.result === 'success' ? 'успех' : r.result === 'partial' ? 'частично' : 'провал'}`,
        r.result === 'success' ? 'good' : 'bad',
      )
      if (r.result !== 'success') return
    }
    applyEffects(a.eff)
    if (a.msg) s.note(a.msg, 'good')
    if (a.eff.some((e) => e.t === 'terminal')) return
    if (a.eff.some((e) => e.t === 'flag' && e.k === 'archive_open')) engine.closeUI()
  }
  return (
    <div className="fixed inset-0 bg-black/85 flex items-center justify-center pointer-events-auto p-6">
      <div className="crt border-2 border-green-800/70 w-full max-w-[1100px] h-[640px] p-5 flex flex-col font-mono relative overflow-hidden">
        <div className="scan" style={{ position: 'absolute' }} />
        <div className="flex justify-between border-b border-green-700/50 pb-2 mb-3">
          <div>
            <div className="text-lg tracking-widest">{def.title}</div>
            <div className="text-xs opacity-60">{def.header}</div>
          </div>
          <button className="text-xs border border-green-700/60 px-3" onClick={() => engine.closeUI()}>
            [ ESC ]
          </button>
        </div>
        {needHack ? (
          <HackGame
            id={id}
            def={def}
            onWin={() => {
              useGame.setState({ hacked: { ...useGame.getState().hacked, [id]: true } })
              s.note('Доступ получен', 'good')
            }}
            onClose={() => engine.closeUI()}
          />
        ) : (
          <div className="grid grid-cols-[300px_1fr] gap-4 flex-1 min-h-0">
            <div className="overflow-y-auto border-r border-green-800/40 pr-2">
              {def.entries.map((e) => (
                <div
                  key={e.id}
                  onClick={() => open(e)}
                  className={`px-2 py-1.5 cursor-pointer text-sm hover:bg-green-400/10 ${sel === e.id ? 't-sel' : ''}`}
                >
                  {unlocked(e) ? '▸' : '▪'} {e.title}
                  {!unlocked(e) && <span className="text-red-400 text-[10px]"> зашифр.</span>}
                </div>
              ))}
              {def.actions && (
                <div className="mt-4 border-t border-green-800/40 pt-2">
                  {def.actions
                    .filter((a) => !a.if || (a.if.not ? !s.flags[a.if.not] : true))
                    .map((a, i) => (
                      <button
                        key={i}
                        onClick={() => runAction(a)}
                        className="block w-full text-left border border-green-600/60 px-2 py-1.5 text-xs mb-2 hover:bg-green-400/20"
                      >
                        ⏵ {a.label}
                      </button>
                    ))}
                </div>
              )}
            </div>
            <div className="overflow-y-auto whitespace-pre-wrap text-[15px] leading-relaxed">
              {entry ? (
                unlocked(entry) ? (
                  entry.body
                ) : (
                  <span className="text-red-400">{entry.locked ?? 'ДОСТУП ОГРАНИЧЕН.'}</span>
                )
              ) : (
                'Выберите запись.'
              )}
            </div>
          </div>
        )}
        <div className="text-[10px] opacity-50 mt-2">
          Взлом: {skillNow('hacking')} · Наука: {skillNow('science')} · Электроника: {skillNow('electronics')}
        </div>
      </div>
    </div>
  )
}
