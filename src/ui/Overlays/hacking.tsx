import { History } from './hacking/history'
import { useHackController } from './hacking/useHackController'
import { WordsGrid } from './hacking/words-grid'
export { getTerm } from './hacking/resolver'
export { HACK_WORDS } from './hacking/words'
export function HackGame(props: Parameters<typeof useHackController>[0]) {
  const ctx = useHackController(props)
  const { def, onClose, hacking, maxAtt, att, diffTooHigh } = ctx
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
          <WordsGrid ctx={ctx} />
          <History ctx={ctx} />
        </div>
      )}
      <button className="mt-6 border border-green-700/60 px-3 py-1 text-xs" onClick={onClose}>
        [ ОТКЛЮЧИТЬСЯ ]
      </button>
    </div>
  )
}
