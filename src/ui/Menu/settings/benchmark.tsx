import { useState } from 'react'
import { engine } from '../../../engine/engine'
import { reportText, usePerf } from '../../../engine/perf/store'
import { useGame } from '../../../game/store'
import { Title } from '../../kit'

/** Замер на своей видеокарте: 12 секунд, камера обходит круг, сборка нового шейдера видна отдельной строкой. */
export function Benchmark() {
  const report = usePerf((s) => s.report)
  const playing = useGame((s) => s.screen === 'game')
  const [copied, setCopied] = useState(false)
  const start = () => { engine.closeUI(); engine.perf.start(); engine.lock() }
  const copy = async () => {
    if (!report) return
    try { await navigator.clipboard.writeText(reportText(report)); setCopied(true) } catch { useGame.getState().note('Браузер не дал доступ к буферу обмена', 'warn') }
  }
  return (
    <div>
      <Title>Замер</Title>
      <div className="flex gap-1 mb-2">
        <button className="btn" disabled={!playing} onClick={start}>Замерить здесь, 12 с</button>
        {report && <button className="btn" onClick={() => void copy()}>{copied ? 'Скопировано' : 'Копировать отчёт'}</button>}
      </div>
      {!playing && <div className="text-[11px] text-stone-500 mb-2">Замер идёт в игровом мире: начните или загрузите игру.</div>}
      {report && <pre className="text-[11px] text-stone-300 whitespace-pre-wrap mb-2 select-text">{reportText(report)}</pre>}
    </div>
  )
}
