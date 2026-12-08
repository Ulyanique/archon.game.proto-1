import { MINE_LOAD_WATTS, MINE_SURVEY } from '../data/mine-survey'
import { G, useGame } from '../store'
import { advanceQuest } from './quests/advance'

interface MinePowerState {
  on: boolean
  wh: number
  at: number
}
const key = 'mine:face-power'
/** Lazy energy integration against the monotonic GAME clock. No timers, global cache,
 * offline wall-clock drain, or need to keep the chunk loaded. Saves contain the anchor. */
export function minePower(flags = G().flags, time = G().time) {
  const raw = flags[key] as Partial<MinePowerState> | undefined
  const valid =
    !!raw &&
    typeof raw.on === 'boolean' &&
    typeof raw.wh === 'number' &&
    Number.isFinite(raw.wh) &&
    typeof raw.at === 'number' &&
    Number.isFinite(raw.at)
  const on = valid && raw.on === true
  // Old saves have no circuit. A malformed present anchor fails closed rather
  // than silently regenerating a fresh battery on every render frame.
  const stored = valid ? Math.max(0, Math.min(MINE_SURVEY.capacityWh, raw.wh!)) : raw === undefined ? MINE_SURVEY.reserveWh : 0
  const at = valid ? raw.at! : time
  const wh = Math.max(0, stored - (on ? Math.max(0, time - at) * MINE_LOAD_WATTS : 0))
  return { on, wh, enabled: on && wh > 0, hours: wh / MINE_LOAD_WATTS }
}
export function toggleMinePower() {
  const s = G(),
    p = minePower()
  if (!p.on && p.wh <= 0) {
    s.note('Аккумулятор забоя разряжен. Зарядного источника здесь нет; используйте личный фонарь.', 'warn')
    return false
  }
  const on = !p.on
  useGame.setState({ flags: { ...s.flags, [key]: { on, wh: p.wh, at: s.time } satisfies MinePowerState } })
  if (on) {
    advanceQuest('side_mine', 'lit')
    G().note(`Свет забоя включён: ${Math.round(p.wh)} Вт·ч, около ${p.hours.toFixed(1)} игровых ч. Вентиляция отключена.`, 'good')
  } else G().note(`Свет забоя отключён. Остаток ${Math.round(p.wh)} Вт·ч сохранён.`)
  return true
}
export function minePowerPrompt() {
  const p = minePower()
  return `${p.on ? 'Отключить' : 'Включить'} свет забоя · ${Math.round(p.wh)} Вт·ч${p.wh <= 0 ? ' · РАЗРЯЖЕН' : ''}`
}
