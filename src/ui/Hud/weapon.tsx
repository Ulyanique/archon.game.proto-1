import { memo } from 'react'
import { quickSlot } from '../../engine/player'
import { ITEMS } from '../../game/data'
import { hudPropsEqual, type HudViewState } from './useHudState'
export const Weapon = memo(
  function Weapon({ ctx }: { ctx: HudViewState }) {
    const { w, cond, mag, reserve, inventory, quick, equippedWeapon } = ctx
    if (ctx.driving || ctx.swimming) return null
    return (
    <>
      <div className="absolute bottom-4 right-4 text-right">
        <div className="text-[11px] tracking-widest uppercase text-stone-400">
          {w.name}
          {cond < 60 && <span className="text-orange-400"> · износ {Math.round(100 - cond)}%</span>}
        </div>
        {w.mag > 0 ? (
          <div className="text-4xl font-bold text-amber-300 leading-none">
            {mag}
            <span className="text-lg text-stone-500"> / {reserve}</span>
          </div>
        ) : (
          <div className="text-xl text-stone-400">{w.type === 'throw' ? `×${inventory.g_frag ?? 0}` : '—'}</div>
        )}
        <div className="flex gap-1 justify-end mt-2 pointer-events-auto">
          {quick.map((q, i) => (
            <button
              type="button"
              key={i}
              aria-label={q ? `Быстрый слот ${i + 1}: ${ITEMS[q].name}` : `Быстрый слот ${i + 1} (пусто)`}
              onTouchStart={(e) => {
                if (!q) return
                e.stopPropagation()
                quickSlot(i)
              }}
              onClick={(e) => {
                if (!q) return
                e.stopPropagation()
                if (e.detail === 0 || !('ontouchstart' in window)) quickSlot(i)
              }}
              className={`w-8 h-8 border text-[9px] flex flex-col items-center justify-center bg-black/50 ${q && equippedWeapon === q ? 'border-amber-400 text-amber-300' : 'border-stone-700 text-stone-500'} ${q ? 'cursor-pointer active:bg-amber-900/40' : 'cursor-default'}`}
            >
              <div className="text-[8px] text-stone-600">{i + 1}</div>
              <div className="leading-none truncate w-7 text-center">{q ? ITEMS[q].name.slice(0, 5) : ''}</div>
              {q && ITEMS[q].cat !== 'weapon' && <div className="text-[8px] text-amber-500">×{inventory[q] ?? 0}</div>}
            </button>
          ))}
        </div>
      </div>
    </>
    )
  },
  hudPropsEqual(['w', 'cond', 'mag', 'reserve', 'inventory', 'quick', 'equippedWeapon', 'driving', 'swimming']),
)
