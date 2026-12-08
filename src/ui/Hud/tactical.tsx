import { PART_NAMES } from '../../game/rules'
import type { HudViewState } from './useHudState'
export function Tactical({ ctx }: { ctx: HudViewState }) {
  const { tactical, d, ap, aimPart, w } = ctx
  return (
    <>
      {tactical && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 text-center">
          <div className="text-sky-300 tracking-[.4em] text-xs mb-1 flick">ТАКТИЧЕСКИЙ РЕЖИМ</div>
          <div className="flex gap-1 justify-center">
            {Array.from({ length: d.apMax }).map((_, i) => (
              <div key={i} className={`w-3 h-5 border ${i < Math.floor(ap) ? 'bg-sky-400/80 border-sky-200' : 'border-sky-900'}`} />
            ))}
          </div>
          <div className="text-[11px] text-stone-300 mt-1">
            Цель: <span className="text-sky-300">{PART_NAMES[aimPart]}</span> (V) · выстрел {w.ap} AP · Q — выход
          </div>
        </div>
      )}
    </>
  )
}
