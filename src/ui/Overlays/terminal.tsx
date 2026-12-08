import { useRef } from 'react'
import { engine } from '../../engine/engine'
import { skillNow } from '../../game/logic'
import { useGame } from '../../game/store'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { HackGame } from './hacking'
import { Content } from './terminal/content'
import { Entries } from './terminal/entries'
import { Header } from './terminal/header'
import { useTerminalController } from './terminal/useTerminalController'
export function TerminalUI() {
  const ctx = useTerminalController()
  const { id, s, def, needHack } = ctx
  const paper = def.medium === 'paper'
  const card = useRef<HTMLDivElement>(null)
  useFocusTrap(card)
  return (
    <div ref={card} className="fixed inset-0 bg-black/85 flex items-center justify-center pointer-events-auto p-6" role="dialog" aria-modal="true" aria-label="терминал">
      <div
        className={
          paper
            ? 'paper-reader border-2 w-full max-w-[1100px] h-[640px] p-5 flex flex-col font-mono relative overflow-hidden'
            : 'crt border-2 border-green-800/70 w-full max-w-[1100px] h-[640px] p-5 flex flex-col font-mono relative overflow-hidden'
        }
      >
        {!paper && <div className="scan" style={{ position: 'absolute' }} />}
        <Header ctx={ctx} />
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
            <Entries ctx={ctx} />
            <Content ctx={ctx} />
          </div>
        )}
        <div className="text-[10px] opacity-50 mt-2">
          {paper ? (
            'Бумажные полевые записи · чтение не требует питания · нажмите на запись, чтобы скопировать её в журнал'
          ) : (
            <>
              Взлом: {skillNow('hacking')} · Наука: {skillNow('science')} · Электроника: {skillNow('electronics')}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
