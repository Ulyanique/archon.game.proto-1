import { perkAvailable, takePerk } from '../../../game/logic'
import { PERKS, SKILLS } from '../../../game/rules'
import { useGame } from '../../../game/store'
import { Tag, Title } from '../../kit'

export function PerksTab() {
  const ch = useGame((s) => s.character)
  useGame((s) => s.inventory)
  return (
    <div className="h-full overflow-y-auto">
      <div className="flex justify-between">
        <Title>Перки</Title>
        <div className="text-sm text-green-400">Очков: {ch.perkPoints} · новый перк на каждом чётном уровне</div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {PERKS.map((p) => {
          const why = perkAvailable(p)
          const has = ch.perks.includes(p.id)
          return (
            <div key={p.id} className={`border p-3 ${has ? 'border-green-600/60 bg-green-900/10' : 'border-stone-800'}`}>
              <div className="flex justify-between items-start">
                <div className="text-amber-200">{p.name}</div>
                {has ? <Tag tone="green">Получен</Tag> : <Tag tone="gray">ур. {p.level}</Tag>}
              </div>
              <div className="text-xs text-stone-300 my-1.5 leading-relaxed">{p.desc}</div>
              <div className="flex items-center justify-between">
                <div className="text-[10px] text-stone-500">
                  {p.special && `${p.special[0]} ≥ ${p.special[1]} `}
                  {p.skill && `${SKILLS.find((k) => k.id === p.skill![0])!.name} ≥ ${p.skill[1]}`}
                </div>
                {!has && (
                  <button className="btn good" disabled={!!why} onClick={() => takePerk(p.id)}>
                    {why ?? 'Взять'}
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
