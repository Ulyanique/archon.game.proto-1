import { skillNow, spendSkill } from '../../../game/logic'
import { SKILLS, skillBase, skillValue, type SkillId } from '../../../game/rules'
import { useGame } from '../../../game/store'
import { Title } from '../../kit'

export function SkillsTab() {
  const ch = useGame((s) => s.character)
  useGame((s) => s.inventory)
  return (
    <div className="h-full overflow-y-auto">
      <div className="flex justify-between">
        <Title>Навыки</Title>
        <div className="text-sm text-green-400">Очков: {ch.skillPoints}</div>
      </div>
      <div className="text-[11px] text-stone-500 mb-3">
        Эффективность навыка зависит от SPECIAL. Ключевые навыки (★) развиваются вдвое быстрее и имеют +15. Инструменты в инвентаре дают
        бонусы.
      </div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-1">
        {SKILLS.map((k) => {
          const v = skillValue(ch, k.id)
          const now = skillNow(k.id)
          return (
            <div key={k.id} className="flex items-center gap-2 border-b border-stone-800 py-1.5">
              <div className="flex-1">
                <div className="text-sm">
                  {ch.tagged.includes(k.id) && <span className="text-amber-400">★ </span>}
                  {k.name}
                </div>
                <div className="text-[10px] text-stone-500">{k.desc}</div>
              </div>
              <div className="text-xs text-stone-500 w-24 text-right">
                база {skillBase(ch, k.id)} · +{ch.invested[k.id] ?? 0}
              </div>
              <div className="w-16 text-right text-lg text-amber-300">
                {now}
                {now > v && <span className="text-xs text-green-400">*</span>}
              </div>
              <button className="btn good" disabled={ch.skillPoints < 1 || v >= 100} onClick={() => spendSkill(k.id as SkillId)}>
                +
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
