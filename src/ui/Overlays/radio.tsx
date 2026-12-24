import { useEffect, useRef, useState } from 'react'
import { audio } from '../../engine/audio'
import { engine } from '../../engine/engine'
import { airLine, cutLine, lineSeconds, openShift, pendingLine, settleCalls, stormReport, type CallResult, type Shift } from '../../game/radio'
import { fmtTime } from '../../game/rules'
import { useGame } from '../../game/store'
import { useFocusTrap } from '../hooks/useFocusTrap'

const trustName = (trust: number) => (trust >= 75 ? 'Вас слушают молча' : trust >= 55 ? 'Вам верят' : trust >= 35 ? 'К вам привыкают' : trust >= 15 ? 'Вас включают для фона' : 'Вас выключают')

/** Что уже прозвучало в текущем звонке. Вырезанное видно только ведущему. */
function Transcript({ shift, index }: { shift: Shift; index: number }) {
  return shift.log.filter((record) => record.call === index).map((record) => (
    <p key={record.line} className={record.cut ? 'text-stone-600 line-through' : 'text-stone-200'}>{shift.calls[index].lines[record.line].text}</p>
  ))
}
function Summary({ news, trust }: { news: CallResult[]; trust: number }) {
  return (
    <div className="flex-1 overflow-y-auto pr-1" role="status">
      <div className="panel-t mb-2">Что было потом</div>
      {news.map(({ call, cut, outcome }) => (
        <div key={call.id} className="border-l-2 border-stone-700 pl-3 mb-3">
          <div className="text-[11px] text-stone-500">{call.topic} · {!call.cut ? 'разговор' : cut ? 'главное вырезано' : 'вышло целиком'}</div>
          <div className="text-sm text-stone-200">{outcome.news}</div>
        </div>
      ))}
      <div className="text-xs text-stone-400">Доверие слушателей: {Math.round(trust)} из 100. {trustName(trust)}.</div>
    </div>
  )
}

/** Ночная смена: реплика слышна ведущему раньше, чем слушателям, и её ещё можно вырезать. */
export function RadioDialog() {
  const time = useGame((s) => s.time), calm = useGame((s) => s.settings.noRush)
  const [shift, setShift] = useState(openShift), [news, setNews] = useState<CallResult[]>([])
  const card = useRef<HTMLDivElement>(null), report = useRef(stormReport(time)).current
  useFocusTrap(card, true)
  const line = pendingLine(shift), call = shift.calls[Math.min(shift.call, shift.calls.length - 1)]
  const decide = (cut: boolean) => {
    const next = cut ? cutLine(shift) : airLine(shift)
    if (next === shift) return
    audio.sfx(cut ? 'splice' : 'click')
    setShift(next)
    if (next.done || next.call !== shift.call) { const fresh = settleCalls(next); if (fresh.length) setNews((before) => [...before, ...fresh]) }
  }
  const act = useRef(decide)
  act.current = decide
  useEffect(() => { if (line) audio.sfx('murmur') }, [line])
  useEffect(() => {
    if (!line || calm) return
    const timer = setTimeout(() => act.current(false), lineSeconds(line) * 1000)
    return () => clearTimeout(timer)
  }, [line, calm])
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.repeat || (event.code !== 'Digit1' && event.code !== 'Digit2')) return
      event.preventDefault()
      act.current(event.code === 'Digit2')
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  return (
    <div ref={card} className="fixed inset-0 bg-black/80 flex items-center justify-center pointer-events-auto p-4" role="dialog" aria-modal="true" aria-label="ночной эфир">
      <div className="panel w-full max-w-[860px] h-[min(560px,92vh)] flex flex-col p-5">
        <div className="flex justify-between items-baseline mb-3">
          <div className="text-lg text-amber-300">Ночная линия</div>
          <div className="text-xs text-stone-400 tabular-nums">{line ? <><span className="text-red-400">● в эфире</span> · звонок {shift.call + 1} из {shift.calls.length} · </> : null}{fmtTime(time)}</div>
        </div>
        {!line || !call ? <Summary news={news} trust={shift.trust} /> : (
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_230px] gap-5 flex-1 min-h-0">
            <div className="flex flex-col min-h-0">
              <div className="text-sm text-stone-100">{call.caller}</div>
              <div className="text-[11px] text-stone-500 mb-3">{call.topic}</div>
              <div className="flex-1 overflow-y-auto text-sm space-y-2 pr-1"><Transcript shift={shift} index={shift.call} /></div>
              <div className="border border-amber-800/70 p-3 mt-3" aria-live="polite">
                <div className="text-[10px] uppercase tracking-widest text-stone-500 mb-1">Слышите только вы</div>
                <p className="text-[15px] text-amber-100 min-h-[3em]">{line.text}</p>
                <div className="h-0.5 bg-stone-800 mt-2 overflow-hidden">
                  {!calm && <div key={`${shift.call}:${shift.line}`} className="h-full bg-amber-500 origin-left air-delay" style={{ animationDuration: `${lineSeconds(line)}s` }} />}
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-4 text-xs overflow-y-auto">
              <div><div className="panel-t mb-1">Справка редактора</div><p className="text-stone-300">{call.brief}</p></div>
              <div><div className="panel-t mb-1">Приёмник</div><p className="text-stone-300">{report}</p></div>
              <div><div className="panel-t mb-1">Слушатели</div><p className="text-stone-300">{trustName(shift.trust)}</p></div>
              <label className="flex items-center gap-2 text-stone-400 mt-auto cursor-pointer"><input type="checkbox" checked={calm} onChange={(event) => { const { set, settings } = useGame.getState(); set({ settings: { ...settings, noRush: event.target.checked } }) }} /> Без спешки</label>
            </div>
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2 mt-4">
          {line && <button type="button" className="btn good" onClick={() => decide(false)}>1 · В эфир</button>}
          {line && <button type="button" className="btn" disabled={shift.cuts <= 0} onClick={() => decide(true)}>2 · Вырезать ({shift.cuts})</button>}
          <button type="button" className="btn" onClick={() => engine.closeUI()}>{line ? 'Уйти из эфира (Esc)' : 'Закрыть (Esc)'}</button>
        </div>
      </div>
    </div>
  )
}
