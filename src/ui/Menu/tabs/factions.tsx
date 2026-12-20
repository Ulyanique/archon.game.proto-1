import { FACTIONS } from '../../../game/rules'
import { useGame } from '../../../game/store'
import { repLabel } from '../../kit'

export function FactionsTab() {
  const rep = useGame((s) => s.rep)
  return (
    <div className="h-full overflow-y-auto grid grid-cols-2 gap-3">
      {FACTIONS.map((f) => {
        const v = rep[f.id] ?? 0
        const [lab, cls] = repLabel(v)
        return (
          <div key={f.id} className="border border-stone-800 p-3">
            <div className="flex justify-between items-baseline">
              <div className="text-lg" style={{ color: f.color }}>
                {f.name}
              </div>
              <div className={`text-xs ${cls}`}>
                {lab} ({v})
              </div>
            </div>
            <div className="relative h-2 bg-black/70 border border-white/10 my-2">
              <div className="absolute top-0 bottom-0 w-px bg-white/40 left-1/2" />
              <div
                className="absolute top-0 bottom-0"
                style={{ background: f.color, left: v >= 0 ? '50%' : `${50 + v / 2}%`, width: `${Math.abs(v) / 2}%` }}
              />
            </div>
            <div className="text-xs text-stone-300 italic mb-2">«{f.ideology}»</div>
            <div className="text-[11px] text-stone-400 space-y-0.5">
              <div>
                <span className="text-stone-500">Лидер:</span> {f.leader}
              </div>
              <div>
                <span className="text-stone-500">Экономика:</span> {f.economy}
              </div>
              <div>
                <span className="text-stone-500">Отношение к Архону:</span> {f.archon}
              </div>
              <div>
                <span className="text-stone-500">Внутренние конфликты:</span> {f.inner}
              </div>
            </div>
          </div>
        )
      })}
      <div className="col-span-2 text-[11px] text-stone-500">
        Репутация контекстна: вы можете быть героем одного поселения и преступником для другого. Хартия, Церковь и Крысы по-разному
        реагируют на ваши поступки.
      </div>
    </div>
  )
}
