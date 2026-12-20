import type { HackControllerState } from './useHackController'
export function History({ ctx }: { ctx: HackControllerState }) {
  const { hacking, hist, lock, removeDud } = ctx
  return (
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
  )
}
