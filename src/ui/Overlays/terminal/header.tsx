import { engine } from '../../../engine/engine'
import type { TerminalControllerState } from './useTerminalController'
export function Header({ ctx }: { ctx: TerminalControllerState }) {
  const { def } = ctx
  return (
    <div className="flex justify-between border-b border-green-700/50 pb-2 mb-3">
      <div>
        <div className="text-lg tracking-widest">{def.title}</div>
        <div className="text-xs opacity-60">{def.header}</div>
      </div>
      <button className="text-xs border border-green-700/60 px-3" onClick={() => engine.closeUI()}>
        [ ESC ]
      </button>
    </div>
  )
}
