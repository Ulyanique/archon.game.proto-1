import { memo } from 'react'
import { Compass } from './compass'
import { hudPropsEqual, type HudViewState } from './useHudState'
export const Heading = memo(
  function Heading({ ctx }: { ctx: HudViewState }) {
    const { settings } = ctx
    return (
      <>
        {settings.showCompass && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2">
            <Compass />
          </div>
        )}
      </>
    )
  },
  hudPropsEqual(['settings']),
)
