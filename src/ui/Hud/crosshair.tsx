import type { HudViewState } from './useHudState'
export function Crosshair({ ctx }: { ctx: HudViewState }) {
  const { aiming, spreadPx, hit, interactPrompt, holdPrompt } = ctx
  if (ctx.driving || ctx.swimming) return null
  return (
    <>
      <div className="absolute left-1/2 top-1/2">
        {!aiming && (
          <div style={{ transform: 'translate(-50%,-50%)' }} className="relative">
            <div className="absolute w-1 h-1 rounded-full bg-white/90" style={{ left: -2, top: -2 }} />
            {[0, 90, 180, 270].map((a) => (
              <div
                key={a}
                className="absolute bg-white/60"
                style={{ width: 6, height: 1.5, left: -3, top: -0.75, transform: `rotate(${a}deg) translateX(${spreadPx}px)` }}
              />
            ))}
          </div>
        )}
        {hit && (
          <div
            key={hit.id}
            style={{ transform: 'translate(-50%,-50%)', animation: 'hit-marker .2s ease-out forwards' }}
            className={`absolute text-2xl font-black ${hit.kill ? 'text-red-500' : hit.crit ? 'text-amber-200' : 'text-white'}`}
          >
            ✕
          </div>
        )}
        {hit && hit.damage > 0 && (
          <div
            key={`damage-${hit.id}`}
            className={`pointer-events-none absolute left-1/2 top-5 -translate-x-1/2 whitespace-nowrap font-bold drop-shadow ${hit.crit ? 'text-amber-200' : 'text-white'}`}
            style={{ animation: 'hit-damage .65s ease-out forwards' }}
          >
            {Math.round(hit.damage)}{hit.crit ? '  CRIT' : ''}
          </div>
        )}
        {(interactPrompt || holdPrompt) && (
          <div className="absolute top-8 -translate-x-1/2 text-center whitespace-nowrap">
            {interactPrompt && (
              <div className="bg-black/70 border border-amber-500/50 px-3 py-1 text-sm text-amber-200">{interactPrompt}</div>
            )}
            {holdPrompt && <div className="mt-1 text-xs text-stone-300 bg-black/60 px-2 py-0.5">{holdPrompt}</div>}
          </div>
        )}
      </div>
    </>
  )
}
