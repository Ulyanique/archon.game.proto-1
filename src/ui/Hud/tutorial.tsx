import { memo } from 'react'
import { TUTORIAL_TOTAL, tutorialProgress, tutorialStep } from '../../game/tutorial'
import { hudPropsEqual, type HudViewState } from './useHudState'
export const Tutorial = memo(
  function Tutorial({ ctx }: { ctx: HudViewState }) {
    const { uiPaused, flags } = ctx
    return (
    <>
      {!uiPaused &&
        !flags.tut_done &&
        (() => {
          const step = tutorialStep(flags)
          if (!step) return null
          const done = tutorialProgress(flags)
          return (
            <div className="absolute bottom-24 left-4 w-[330px] tut-card">
              <div className="flex items-baseline justify-between">
                <div className="text-[10px] tracking-widest uppercase text-amber-500">
                  Обучение {done + 1}/{TUTORIAL_TOTAL}
                </div>
                <div className="flex gap-0.5">
                  {Array.from({ length: TUTORIAL_TOTAL }, (_, i) => (
                    <span key={i} className={`w-1.5 h-1.5 ${i <= done ? 'bg-amber-500' : 'bg-stone-700'}`} />
                  ))}
                </div>
              </div>
              <div className="text-sm text-stone-200 mt-0.5">{step.text}</div>
              <div className="text-[11px] text-stone-500">{step.hint}</div>
            </div>
          )
        })()}
    </>
    )
  },
  hudPropsEqual(['uiPaused', 'flags']),
)
