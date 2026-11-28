import { INTRO } from '../../game/story'
import type { HudViewState } from './useHudState'
export function Intro({ ctx }: { ctx: HudViewState }) {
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
      {hudMsg && <div className="absolute bottom-40 inset-x-0 text-center text-amber-200">{hudMsg}</div>}
    </>
  )
}
