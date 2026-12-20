import { PART_NAMES } from '../../game/rules'
import { Bar } from '../kit'
import type { HudViewState } from './useHudState'
export function Target({ ctx }: { ctx: HudViewState }) {
  const { target } = ctx
  return (
    <>
      {target && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 w-64 text-center">
          <div className="text-xs tracking-widest text-stone-200">
            {target.name}
            {target.part && (
              <span className="text-sky-300">
                {' '}
                · {PART_NAMES[target.part as 'head']}
                {target.chance !== undefined && ` · ${target.chance}%`}
              </span>
            )}
          </div>
          <Bar value={target.hp} max={target.max} color="#c0463a" h={5} />
        </div>
      )}
    </>
  )
}
