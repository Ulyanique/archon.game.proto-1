import { useEffect, useMemo, useState } from 'react'
import { gainXp, hasPerk, skillNow } from '../../game/logic'
import { PROC_LOGS, TERMINALS, type TermDef } from '../../game/story'

// ───────────────────────── Терминал ─────────────────────────
export const HACK_WORDS = [
  'СИГНАЛ',
  'КОНТУР',
  'ДОСТУП',
  'ПРОТОН',
  'ПАРОЛЬ',
  'МОДУЛЬ',
  'РАДИУС',
  'ФИЛЬТР',
  'СЕКТОР',
  'ТУРБИН',
  'ЗАПРОС',
  'ПРИКАЗ',
  'ПЕЧАТЬ',
  'БЛАНКИ',
]

export function getTerm(id: string): TermDef {
  if (TERMINALS[id]) return TERMINALS[id]
  if (id.startsWith('proc:')) {
    const [, a, b] = id.split(':').map(Number) as any
    const e = [PROC_LOGS[a % PROC_LOGS.length], PROC_LOGS[b % PROC_LOGS.length]]
    return {
      title: 'СЛУЖЕБНЫЙ ТЕРМИНАЛ',
      header: 'Локальный узел · журнал событий',
      entries: e
        .map((x, i) => ({ id: 'p' + i, title: x[0], body: x[1] }))
        .concat([
          {
            id: 'p9',
            title: 'Координаты соседних объектов',
            body: 'Данные карты синхронизированы. Узлы ближайших сайтов отмечены на карте.',
          },
        ]),
    }
  }
  return { title: 'ТЕРМИНАЛ', header: 'Нет данных', entries: [{ id: 'x', title: 'Журнал', body: 'Пусто. Или так задумано.' }] }
}

export function HackGame({ id, def, onWin, onClose }: { id: string; def: TermDef; onWin: () => void; onClose: () => void }) {
  const hacking = skillNow('hacking')
  const n = Math.min(12, 6 + Math.floor((def.hack ?? 30) / 15))
  const game = useMemo(() => {
    const words = [...HACK_WORDS].sort(() => Math.random() - 0.5).slice(0, n)
    return { words, answer: words[Math.floor(Math.random() * words.length)] }
  }, [id, n])
  const maxAtt = 3 + Math.floor(hacking / 40) + (hasPerk('techgenius') ? 2 : 0)
  const [att, setAtt] = useState(maxAtt)
  const [hist, setHist] = useState<string[]>([])
  const [dud, setDud] = useState<string[]>([])
  const [lock, setLock] = useState(0)
  useEffect(() => {
    if (lock > 0) {
      const t = setTimeout(() => setLock(lock - 1), 1000)
      return () => clearTimeout(t)
    }
  }, [lock])
  const pick = (w: string) => {
    if (lock > 0 || dud.includes(w)) return
    if (w === game.answer) {
      gainXp(50)
      onWin()
      return
    }
    const like = [...w].filter((c, i) => c === game.answer[i]).length
    setHist((h) => [...h, `> ${w}  СОВПАДЕНИЕ ${like}/6`])
    setAtt(att - 1)
    if (att - 1 <= 0) {
      setHist((h) => [...h, '> ТЕРМИНАЛ ЗАБЛОКИРОВАН (20 с)'])
      setLock(20)
      setAtt(maxAtt)
    }
  }
  const removeDud = () => {
    const cand = game.words.filter((w) => w !== game.answer && !dud.includes(w))
    if (cand.length) setDud([...dud, cand[Math.floor(Math.random() * cand.length)]])
  }
  const diffTooHigh = hacking < (def.hack ?? 0) - 30
  return (
    <div>
      <div className="text-lg mb-1">ДОСТУП ЗАЩИЩЁН. Требуется авторизация.</div>
      <div className="text-xs opacity-70 mb-3">
        Выберите пароль среди вариантов. Система показывает число совпадающих позиций. Попыток: {att}/{maxAtt}. Взлом: {hacking}.
      </div>
      {diffTooHigh ? (
        <div className="text-red-400">СИСТЕМА ТРЕБУЕТ ВЗЛОМ ≥ {(def.hack ?? 0) - 30}. Попробуйте другой способ проникновения.</div>
      ) : (
        <div className="grid grid-cols-[1fr_1fr] gap-6">
          <div className="grid grid-cols-3 gap-2">
            {game.words.map((w) => (
              <button
                key={w}
                disabled={lock > 0 || dud.includes(w)}
                onClick={() => pick(w)}
                className="border border-green-700/60 py-2 hover:bg-green-400/20 disabled:opacity-30 tracking-widest"
              >
                {dud.includes(w) ? '......' : w}
              </button>
            ))}
          </div>
          <div className="font-mono text-sm space-y-1">
            <div>
              {hist.map((h, i) => (
                <div key={i}>{h}</div>
              ))}
            </div>
            {lock > 0 && <div className="text-red-400">Блокировка: {lock}</div>}
            {hacking >= 50 && (
              <button className="border border-green-700/60 px-2 py-1 text-xs mt-2" onClick={removeDud}>
                [ убрать ложный вариант ]
              </button>
            )}
          </div>
        </div>
      )}
      <button className="mt-6 border border-green-700/60 px-3 py-1 text-xs" onClick={onClose}>
        [ ОТКЛЮЧИТЬСЯ ]
      </button>
    </div>
  )
}
