import { useRef, useState } from 'react'
import { engine } from '../../engine/engine'
import { CAT_NAMES, ITEMS } from '../../game/data'
import {
  carryMax,
  hoursUntil,
  sleepAtHome,
  stashDepositMaterials,
  stashPut,
  stashTake,
  stashWeight,
  weightOf,
} from '../../game/logic'
import { derived, fmtTime } from '../../game/rules'
import { useGame } from '../../game/store'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { RadioDialog } from './radio'

function SleepDialog() {
  const s = useGame()
  const [hours, setHours] = useState(8)
  const card = useRef<HTMLDivElement>(null)
  useFocusTrap(card, true)
  const d = derived(s.character)
  const wakeTime = fmtTime(s.time + hours)
  const previewHp = hours >= 6 ? d.hpMax : Math.min(d.hpMax, Math.round(s.hp + d.hpMax * 0.17 * hours))
  const toMorning = hoursUntil(7, s.time)
  const toEvening = hoursUntil(20, s.time)
  return (
    <div
      ref={card}
      className="fixed inset-0 bg-black/80 flex items-center justify-center pointer-events-auto p-6"
      role="dialog"
      aria-modal="true"
      aria-label="отдых дома"
    >
      <div className="panel w-full max-w-[540px] flex flex-col p-5">
        <div className="flex justify-between items-baseline mb-1">
          <div className="text-lg text-amber-300">Кровать · Жилой блок, кв. 3</div>
          <div className="text-xs text-stone-400">сейчас {fmtTime(s.time)}</div>
        </div>
        <div className="text-xs text-stone-400 mb-4">
          Сон в собственной комнате восстанавливает здоровье и выносливость, снижает облучение и записывает автосохранение.
        </div>

        <div className="border border-stone-800 p-3 mb-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-400">Длительность сна</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn px-2.5"
                aria-label="Уменьшить часы сна"
                disabled={hours <= 1}
                onClick={() => setHours((h) => Math.max(1, h - 1))}
              >
                −
              </button>
              <span className="text-base text-amber-200 min-w-[11rem] text-center">
                {hours} ч → подъём в {wakeTime}
              </span>
              <button
                type="button"
                className="btn px-2.5"
                aria-label="Увеличить часы сна"
                disabled={hours >= 12}
                onClick={() => setHours((h) => Math.min(12, h + 1))}
              >
                +
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            <button type="button" className={`btn text-xs ${hours === 4 ? 'good' : ''}`} onClick={() => setHours(4)}>
              4 ч (передышка)
            </button>
            <button type="button" className={`btn text-xs ${hours === 8 ? 'good' : ''}`} onClick={() => setHours(8)}>
              8 ч (полный сон)
            </button>
            <button type="button" className="btn text-xs" onClick={() => setHours(toMorning)}>
              До утра (07:00 · {toMorning} ч)
            </button>
            <button type="button" className="btn text-xs" onClick={() => setHours(toEvening)}>
              До вечера (20:00 · {toEvening} ч)
            </button>
          </div>
        </div>

        <div className="text-xs text-stone-300 space-y-1 mb-4">
          <div>
            Здоровье: {Math.round(s.hp)} / {d.hpMax} → <span className="text-green-300">{previewHp} / {d.hpMax}</span>
          </div>
          {s.rad > 0 && (
            <div>
              Радиация: {Math.round(s.rad)} → <span className="text-cyan-300">{Math.max(0, Math.round(s.rad - hours * 3))}</span>
            </div>
          )}
          {s.bleeding && (
            <div className={hours >= 4 ? 'text-green-300' : 'text-amber-300'}>
              {hours >= 4 ? 'Кровотечение остановится за время отдыха' : 'Для остановки кровотечения нужно минимум 4 ч сна'}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            className="btn good"
            onClick={() => {
              sleepAtHome(hours)
              engine.lock()
            }}
          >
            Лечь спать
          </button>
          <button type="button" className="btn" onClick={() => engine.closeUI()}>
            Закрыть (Esc)
          </button>
        </div>
      </div>
    </div>
  )
}

function StashDialog() {
  const s = useGame()
  const [query, setQuery] = useState('')
  const card = useRef<HTMLDivElement>(null)
  useFocusTrap(card, true)
  const q = query.trim().toLowerCase()
  const match = (id: string) => !q || ITEMS[id]?.name.toLowerCase().includes(q)

  const storedIds = Object.keys(s.stash)
    .filter((id) => ITEMS[id] && (s.stash[id] ?? 0) > 0 && match(id))
    .sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name))

  const bagIds = Object.keys(s.inventory)
    .filter((id) => ITEMS[id] && !ITEMS[id].quest && (s.inventory[id] ?? 0) > 0 && match(id))
    .sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name))

  const hasMaterials = Object.entries(s.inventory).some(([id, n]) => ITEMS[id]?.cat === 'component' && n > 0)

  return (
    <div
      ref={card}
      className="fixed inset-0 bg-black/80 flex items-center justify-center pointer-events-auto p-6"
      role="dialog"
      aria-modal="true"
      aria-label="личный ящик"
    >
      <div className="panel w-full max-w-[1040px] h-[620px] flex flex-col p-4">
        <div className="flex justify-between items-baseline mb-1">
          <div className="text-lg text-amber-300">Личный ящик · Жилой блок, кв. 3</div>
          <div className="text-xs text-stone-400">
            В ящике: {stashWeight(s.stash)} кг · Рюкзак: {weightOf()} / {carryMax()} кг
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 mb-2">
          <div className="text-[11px] text-stone-500">
            Вещи в личном ящике не нагружают спину и сохраняются между вылазками и перезагрузками.
          </div>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск предмета…"
            aria-label="Поиск предмета в ящике"
            className="bg-stone-950 border border-stone-800 px-2 py-1 text-xs text-stone-200 w-56"
          />
        </div>

        <div className="grid grid-cols-2 gap-4 flex-1 min-h-0">
          <div className="overflow-y-auto border border-stone-800/80 p-2">
            <div className="panel-t mb-1">В личном ящике</div>
            {storedIds.map((id) => {
              const have = s.stash[id]
              const item = ITEMS[id]
              return (
                <div key={id} className="row flex items-center gap-2 px-2 py-1 text-xs">
                  <div className="flex-1 truncate">
                    {item.name} <span className="text-stone-500">×{have}</span>
                    <span className="ml-1.5 text-[10px] text-stone-600">{CAT_NAMES[item.cat]}</span>
                  </div>
                  <div className="text-[11px] text-stone-500 w-14 text-right">
                    {Math.round(item.weight * have * 10) / 10} кг
                  </div>
                  <button type="button" className="btn good" onClick={() => stashTake(id, 1)}>
                    1
                  </button>
                  {have >= 5 && (
                    <button type="button" className="btn" onClick={() => stashTake(id, 5)}>
                      5
                    </button>
                  )}
                  <button type="button" className="btn" onClick={() => stashTake(id, have)}>
                    всё
                  </button>
                </div>
              )
            })}
            {!storedIds.length && <div className="text-xs text-stone-600 px-2 py-2">Ящик пуст.</div>}
          </div>

          <div className="overflow-y-auto border border-stone-800/80 p-2">
            <div className="panel-t mb-1 flex items-center justify-between">
              <span>Ваш рюкзак</span>
              <button
                type="button"
                className="btn text-[10px]"
                disabled={!hasMaterials}
                onClick={() => stashDepositMaterials()}
              >
                сложить материалы
              </button>
            </div>
            {bagIds.map((id) => {
              const have = s.inventory[id]
              const item = ITEMS[id]
              const worn = s.equipped.weapon === id || s.equipped.armor === id
              return (
                <div key={id} className="row flex items-center gap-2 px-2 py-1 text-xs">
                  <div className="flex-1 truncate">
                    {item.name} <span className="text-stone-500">×{have}</span>
                    {worn && <span className="ml-1.5 text-[10px] text-amber-400">надето</span>}
                  </div>
                  <div className="text-[11px] text-stone-500 w-14 text-right">
                    {Math.round(item.weight * have * 10) / 10} кг
                  </div>
                  <button type="button" className="btn" onClick={() => stashPut(id, 1)}>
                    1
                  </button>
                  {have >= 5 && (
                    <button type="button" className="btn" onClick={() => stashPut(id, 5)}>
                      5
                    </button>
                  )}
                  <button type="button" className="btn" onClick={() => stashPut(id, have)}>
                    всё
                  </button>
                </div>
              )
            })}
            {!bagIds.length && <div className="text-xs text-stone-600 px-2 py-2">Нет вещей для хранения.</div>}
          </div>
        </div>

        <div className="mt-2 text-right">
          <button type="button" className="btn" onClick={() => engine.closeUI()}>
            Закрыть (Esc)
          </button>
        </div>
      </div>
    </div>
  )
}

export function HomeUI() {
  const mode = useGame((s) => s.homeUi)
  if (mode === 'sleep') return <SleepDialog />
  if (mode === 'stash') return <StashDialog />
  if (mode === 'radio') return <RadioDialog />
  return null
}
