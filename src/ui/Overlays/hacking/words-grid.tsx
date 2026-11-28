import type { HackControllerState } from './useHackController'
export function WordsGrid({ ctx }: { ctx: HackControllerState }) {
  const { game, dud, lock, pick } = ctx
  return (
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
  )
}
