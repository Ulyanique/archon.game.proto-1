import { carryMax, weightOf } from '../../../game/logic'
import { BACKGROUNDS, PERKS, SPECIAL_INFO, derived, xpForLevel } from '../../../game/rules'
import { useGame } from '../../../game/store'
import { Bar, Tag, Title } from '../../kit'

export function CharacterTab() {
  const s = useGame()
  const ch = s.character
  const d = derived(ch)
  const bg = BACKGROUNDS.find((b) => b.id === ch.background)!
  const next = xpForLevel(ch.level)
  return (
    <div className="grid grid-cols-3 gap-4 h-full overflow-y-auto">
      <div>
        <Title>Досье</Title>
        <div className="text-2xl text-amber-200">{ch.name}</div>
        <div className="text-xs text-stone-400 mb-2">
          Уровень {ch.level} · {bg.name}
        </div>
        <Bar value={ch.xp} max={next} label="Опыт" color="#5aa0d0" />
        <div className="mt-3 text-xs text-stone-300 leading-relaxed">{bg.desc}</div>
        <div className="mt-3 text-[11px] text-stone-500">{bg.perkHint}</div>
        <Title>Прогресс</Title>
        <div className="grid grid-cols-2 gap-1 text-xs">
          <div>Очки навыков</div>
          <div className="text-green-400">{ch.skillPoints}</div>
          <div>Очки перков</div>
          <div className="text-green-400">{ch.perkPoints}</div>
          <div>Победы в бою</div>
          <div>{s.stats.kills}</div>
          <div>Мирные решения</div>
          <div>{s.stats.peaceful}</div>
          <div>Найдено секретов</div>
          <div>{s.stats.secrets}</div>
          <div>Кредиты</div>
          <div className="text-amber-300">{s.money}</div>
        </div>
      </div>
      <div>
        <Title>S.P.E.C.I.A.L.</Title>
        {SPECIAL_INFO.map((i) => (
          <div key={i.key} className="mb-2">
            <div className="flex items-baseline justify-between">
              <span className="text-amber-300 text-sm">
                {i.short} · {i.name}
              </span>
              <span className="text-xl text-white">{ch.special[i.key]}</span>
            </div>
            <div className="text-[11px] text-stone-500 leading-snug">{i.desc}</div>
          </div>
        ))}
      </div>
      <div>
        <Title>Производные</Title>
        <div className="grid grid-cols-2 gap-y-1 text-xs">
          <div>Здоровье</div>
          <div>
            {Math.round(s.hp)}/{d.hpMax}
          </div>
          <div>Выносливость</div>
          <div>{d.staminaMax}</div>
          <div>Очки действий (AP)</div>
          <div>{d.apMax}</div>
          <div>Переносимый вес</div>
          <div>
            {weightOf()} / {carryMax()} кг
          </div>
          <div>Скорость</div>
          <div>×{d.speed.toFixed(2)}</div>
          <div>Шанс крита</div>
          <div>{Math.round(d.critChance * 100)}%</div>
          <div>Сопр. радиации</div>
          <div>{Math.round(d.radResist * 100)}%</div>
          <div>Очков за уровень</div>
          <div>{d.skillPointsPerLevel}</div>
        </div>
        <Title>Состояние</Title>
        <div className="space-y-2">
          <Bar value={100 - s.hunger} max={100} label="Сытость" color="#6fa86a" />
          <Bar value={100 - s.thirst} max={100} label="Гидратация" color="#5aa0d0" />
          <Bar value={s.rad} max={100} label="Облучение" color="#a0c030" warn={s.rad > 60} />
        </div>
        <div className="mt-2 flex gap-1">
          {s.bleeding && <Tag tone="red">Кровотечение</Tag>}
          {s.infection && <Tag tone="green">Инфекция</Tag>}
        </div>
        <Title>Перки</Title>
        <div className="flex flex-wrap gap-1">
          {ch.perks.length ? (
            ch.perks.map((p) => <Tag key={p}>{PERKS.find((x) => x.id === p)!.name}</Tag>)
          ) : (
            <span className="text-xs text-stone-500">нет</span>
          )}
        </div>
      </div>
    </div>
  )
}
