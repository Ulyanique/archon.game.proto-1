import { memo } from 'react'
import { MAX_AIR } from '../../engine/water/config'
import { INTRO } from '../../game/story'
import { hudPropsEqual, type HudViewState } from './useHudState'
export const Intro = memo(
  function Intro({ ctx }: { ctx: HudViewState }) {
    const { intro, uiPaused, hudMsg } = ctx
    return (
    <>
      {intro && !uiPaused && (
        <div className="absolute inset-0 intro-gate pointer-events-none">
          <div className="intro-text">
            {INTRO.map((t, i) => (
              <div key={i} className="intro-line" style={{ opacity: 0, animation: `introLine 5.2s ${i * 4.2}s forwards` }}>
                {t}
              </div>
            ))}
          </div>
        </div>
      )}
      {ctx.air < MAX_AIR - 0.1 && !uiPaused && (
        <div role="status" className="absolute bottom-56 right-4 bg-black/70 border border-cyan-700 px-3 py-2 text-cyan-100">
          ВОЗДУХ · {Math.ceil(ctx.air)} с
          <div className="h-1 mt-2 bg-slate-700">
            <div className="h-full bg-cyan-300" style={{ width: `${(ctx.air / MAX_AIR) * 100}%` }} />
          </div>
          <div className="text-xs mt-1">
            {ctx.settings.bindings.jump.replace('Key', '')} — всплыть · {ctx.settings.bindings.crouch.replace('Key', '')} — нырнуть
          </div>
        </div>
      )}
      {hudMsg && (
        <div
          data-vehicle-hud={ctx.driving ? true : undefined}
          className={
            ctx.driving
              ? 'absolute bottom-4 right-4 w-[min(32rem,calc(100vw-16rem))] border border-amber-600/40 bg-black/75 px-3 py-2 text-xs leading-relaxed text-amber-200'
              : 'absolute bottom-40 inset-x-0 text-center text-amber-200'
          }
        >
          {hudMsg}
        </div>
      )}
    </>
    )
  },
  hudPropsEqual(['intro', 'uiPaused', 'hudMsg', 'air', 'settings', 'driving']),
)
