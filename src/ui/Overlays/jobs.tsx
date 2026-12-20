import { useRef } from 'react'
import { engine } from '../../engine/engine'
import { acceptJob, canClaim, claimJob, dailyJobs, jobProgress, jobRewardLine, jobState, scoutHint } from '../../game/jobs'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { useGame } from '../../game/store'

// ───────────────────────── Доска работ ─────────────────────────
export function JobsUI() {
  const open = useGame((s) => s.jobsOpen)
  useGame((s) => s.flags)
  useGame((s) => s.stats)
  useGame((s) => s.inventory)
  const card = useRef<HTMLDivElement>(null)
  useFocusTrap(card, open)
  if (!open) return null
  const jobs = dailyJobs()
  const st = jobState()
  return (
    <div ref={card} className="fixed inset-0 bg-black/80 flex items-center justify-center pointer-events-auto p-6" role="dialog" aria-modal="true" aria-label="доска работ">
      <div className="panel w-full max-w-[900px] max-h-[640px] flex flex-col p-4">
        <div className="flex justify-between items-baseline mb-1">
          <div className="text-lg text-amber-300">Доска работ · Приёмная-9</div>
          <div className="text-[11px] text-stone-500">заказы обновляются каждый игровой день</div>
        </div>
        <div className="text-[11px] text-stone-500 mb-3">
          Боллард и Оскар вывешивают то, за что платят сейчас. Заказы можно брать все сразу; награда — кредиты, опыт и репутация поселенцев.
        </div>
        <div className="flex-1 overflow-y-auto space-y-2">
          {jobs.map((def) => {
            const accepted = st[def.id] !== undefined
            const prog = jobProgress(def)
            const ready = canClaim(def)
            return (
              <div
                key={def.id}
                className={`border p-2 ${ready ? 'border-green-700/60 bg-green-900/10' : accepted ? 'border-amber-700/40' : 'border-stone-800'}`}
              >
                <div className="flex items-baseline gap-2">
                  <div className="text-sm text-amber-200 flex-1">{def.title}</div>
                  <div className="text-[10px] text-stone-500 uppercase tracking-widest">
                    {def.kind === 'hunt' ? 'зачистка' : def.kind === 'gather' ? 'сбор' : 'разведка'}
                  </div>
                </div>
                <div className="text-[11px] text-stone-400 mt-0.5">{def.desc}</div>
                {def.kind === 'scout' && !ready && <div className="text-[10px] text-stone-600 mt-0.5">{scoutHint(def.target)}</div>}
                <div className="flex items-center gap-3 mt-1.5">
                  <div className="text-[11px] text-green-300 flex-1">{jobRewardLine(def)}</div>
                  {accepted && (
                    <div className="text-[11px] text-stone-300">
                      прогресс {prog}/{def.need}
                    </div>
                  )}
                  {!accepted && (
                    <button className="btn" onClick={() => acceptJob(def)}>
                      Взять заказ
                    </button>
                  )}
                  {accepted && (
                    <button className={`btn ${ready ? 'good' : ''}`} disabled={!ready} onClick={() => claimJob(def)}>
                      {ready ? 'Сдать' : 'не готово'}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
        <div className="mt-2 text-right">
          <button
            className="btn"
            onClick={() => {
              useGame.setState({ jobsOpen: false })
              engine.lock()
            }}
          >
            Закрыть (Esc)
          </button>
        </div>
      </div>
    </div>
  )
}
