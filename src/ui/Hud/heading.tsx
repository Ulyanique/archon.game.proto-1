import { Compass } from './compass'
import type { HudViewState } from './useHudState'
export function Heading({ ctx }: { ctx: HudViewState }) {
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
}
