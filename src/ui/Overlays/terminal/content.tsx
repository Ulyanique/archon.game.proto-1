import type { TerminalControllerState } from './useTerminalController'
export function Content({ ctx }: { ctx: TerminalControllerState }) {
  const { entry, unlocked } = ctx
  return (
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
  )
}
