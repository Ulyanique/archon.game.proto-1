import { evalCond } from '../../../game/logic'
import type { TerminalControllerState } from './useTerminalController'
export function Entries({ ctx }: { ctx: TerminalControllerState }) {
  const { def, sel, unlocked, open, runAction } = ctx
  return (
    <div className="overflow-y-auto border-r border-green-800/40 pr-2">
      {def.entries.map((e) => (
        <button
          key={e.id}
          type="button"
          style={{ textShadow: 'inherit' }}
          aria-pressed={sel === e.id}
          onClick={() => open(e)}
          className={`block w-full text-left px-2 py-1.5 cursor-pointer text-sm hover:bg-green-400/10 focus-visible:outline focus-visible:outline-1 focus-visible:outline-green-400 ${sel === e.id ? 't-sel' : ''}`}
        >
          {unlocked(e) ? '▸' : '▪'} {e.title}
          {!unlocked(e) && <span className="text-red-400 text-[10px]"> зашифр.</span>}
        </button>
      ))}
      {def.actions && (
        <div className="mt-4 border-t border-green-800/40 pt-2">
          {def.actions
            .filter((a) => evalCond(a.if))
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
  )
}
