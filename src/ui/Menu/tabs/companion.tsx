import { setCompanionHome } from '../../../game/logic'
import { useGame } from '../../../game/store'
import { NPCS, QUESTS } from '../../../game/story'
import { Bar, Tag, Title } from '../../kit'

export function CompanionTab() {
  const c = useGame((s) => s.companion)
  const set = useGame((s) => s.set)
  const flags = useGame((s) => s.flags)
  const kira = NPCS.kira
  const q = useGame((s) => s.quests.comp_kira)
  const statusTag = !c.active ? (
    <Tag tone="gray">Не в отряде</Tag>
  ) : flags.kira_home ? (
    <Tag tone="amber">Ждёт дома</Tag>
  ) : flags.kira_wait ? (
    <Tag tone="amber">Ждёт на месте</Tag>
  ) : (
    <Tag tone="green">В отряде</Tag>
  )
  return (
    <div className="h-full overflow-y-auto">
      <Title>Компаньоны</Title>
      <div className="border border-stone-800 p-4 max-w-2xl">
        <div className="flex justify-between">
          <div className="text-xl text-violet-300">{kira.name}</div>
          {statusTag}
        </div>
        <div className="text-xs text-stone-400 mb-2">{kira.role}</div>
        <div className="text-sm text-stone-300 mb-3">{kira.bio}</div>
        <Bar value={c.approval + 100} max={200} label={`Отношение: ${c.approval}`} color="#9a70c0" />
        <div className="text-xs text-stone-400 mt-3 space-y-1">
          <div>• Стреляет по врагам, использует укрытия; при тяжёлом ранении выбывает на 20 секунд.</div>
          <div>• Видит скрытые панели и сообщает о них; помогает со взломом (+10 к Взлому и Электронике).</div>
          <div>• Несёт часть груза (+40 кг). Лечит вас, если здоровье ниже 30%.</div>
          <div>• Может отдыхать и ждать вас дома на третьем этаже жилого корпуса «Приёмной-9».</div>
          <div>• Не одобряет убийства невинных, ложь и холодные решения. При отношении ниже −60 покидает вас.</div>
        </div>
        {c.active && (
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              className="btn"
              onClick={() => {
                set({ flags: { ...flags, kira_wait: !flags.kira_wait, kira_home: false } })
              }}
            >
              {flags.kira_wait ? 'Идти за мной' : 'Ждать здесь'}
            </button>
            <button className="btn" onClick={() => setCompanionHome(!flags.kira_home)}>
              {flags.kira_home ? 'Забрать из дома' : 'Отправить домой'}
            </button>
          </div>
        )}
        {q && (
          <div className="mt-3 text-xs text-amber-300">
            Личное задание: «{QUESTS.comp_kira.title}» — {q.status === 'done' ? 'выполнено' : 'в процессе'}
          </div>
        )}
      </div>
    </div>
  )
}
