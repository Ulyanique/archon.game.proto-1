import { Bar } from '../kit'
import { LightChip } from './light-chip'
import type { HudViewState } from './useHudState'
export function Vitals({ ctx }: { ctx: HudViewState }) {
  const { bleeding, infection, rad, hunger, thirst, wr, hp, d, stamina } = ctx
  return (
    <>
      <div className="absolute bottom-4 left-4 w-72 space-y-1.5">
        <div className="flex gap-1 text-[10px]">
          <LightChip />
          {bleeding && <span className="text-red-400 border border-red-700/60 px-1">КРОВОТЕЧЕНИЕ</span>}
          {infection && <span className="text-lime-400 border border-lime-700/60 px-1">ИНФЕКЦИЯ</span>}
          {rad > 15 && <span className="text-lime-300 border border-lime-700/60 px-1">РАД {Math.round(rad)}</span>}
          {hunger > 60 && <span className="text-amber-400 border border-amber-700/60 px-1">ГОЛОД</span>}
          {thirst > 60 && <span className="text-sky-300 border border-sky-700/60 px-1">ЖАЖДА</span>}
          {wr > 1 && <span className="text-orange-400 border border-orange-700/60 px-1">ПЕРЕГРУЗ</span>}
        </div>
        <Bar value={hp} max={d.hpMax} color="#c98a3a" label="Здоровье" h={9} warn={hp < d.hpMax * 0.25} />
        <Bar value={stamina} max={d.staminaMax} color="#6fa86a" label="Выносливость" h={5} />
      </div>
    </>
  )
}
