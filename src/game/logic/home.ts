import { ITEMS } from '../data'
import { derived, fmtTime } from '../rules'
import { G, useGame } from '../store'
import { bus } from './bus'
import { setFlag } from './flags'
import { addItem, removeItem } from './inventory'
import { advanceTime } from './time'

/** Число часов от текущего времени до ближайшего целевого часа суток (1..12 ч, с ограничением сверху). */
export function hoursUntil(targetHour: number, now = G().time): number {
  const cur = ((now % 24) + 24) % 24
  let diff = ((targetHour - cur) % 24 + 24) % 24
  if (diff < 0.75) diff += 24
  return Math.max(1, Math.min(12, Math.round(diff)))
}

/** Сон в домашней кровати: продвигает время, восстанавливает силы и запускает автосохранение. */
export function sleepAtHome(rawHours: number): boolean {
  if (!Number.isFinite(rawHours)) return false
  const hours = Math.max(1, Math.min(12, Math.round(rawHours)))
  const before = G()
  const h0 = before.hunger
  const t0 = before.thirst
  advanceTime(hours)
  const after = G()
  const d = derived(after.character)
  const hp = hours >= 6 ? d.hpMax : Math.min(d.hpMax, Math.round(after.hp + d.hpMax * 0.17 * hours))
  const bleeding = hours >= 4 ? false : after.bleeding
  const rad = Math.max(0, Math.round((after.rad - hours * 3) * 10) / 10)
  // Во сне обмен веществ спокойнее походного темпа вдвое.
  const hunger = Math.min(100, h0 + (after.hunger - h0) * 0.5)
  const thirst = Math.min(100, t0 + (after.thirst - t0) * 0.5)
  useGame.setState({
    hp,
    stamina: d.staminaMax,
    ap: d.apMax,
    rad,
    bleeding,
    hunger,
    thirst,
    homeUi: null,
  })
  G().note(`Вы проспали ${hours} ч (${fmtTime(after.time)}) — силы восстановлены`, 'good')
  bus.emit('homeSleep', hours)
  return true
}

/** Суммарный вес вещей, сложенных в личный ящик дома. */
export function stashWeight(stash: Record<string, number> = G().stash): number {
  let w = 0
  for (const [id, n] of Object.entries(stash)) w += (ITEMS[id]?.weight ?? 0) * n
  return Math.round(w * 10) / 10
}

/** Перекладывает предмет из инвентаря игрока в домашний личный ящик. */
export function stashPut(id: string, n = 1): number {
  const item = ITEMS[id]
  if (!item || !Number.isFinite(n) || n <= 0) return 0
  if (item.quest) {
    G().note('Сюжетный предмет лучше держать при себе', 'warn')
    return 0
  }
  const s = G()
  const have = s.inventory[id] ?? 0
  const move = Math.min(have, Math.floor(n))
  if (move <= 0) return 0
  removeItem(id, move)
  const after = G()
  const left = after.inventory[id] ?? 0
  const nextStash = { ...after.stash, [id]: (after.stash[id] ?? 0) + move }
  const patch: Partial<typeof after> = { stash: nextStash }
  if (left <= 0) {
    if (after.equipped.weapon === id) patch.equipped = { ...after.equipped, weapon: 'fists' }
    if (after.equipped.armor === id) patch.equipped = { ...(patch.equipped ?? after.equipped), armor: null }
    if (after.quick.includes(id)) patch.quick = after.quick.map((q) => (q === id ? null : q))
  }
  useGame.setState(patch)
  return move
}

/** Забирает предмет из домашнего личного ящика в инвентарь игрока. */
export function stashTake(id: string, n = 1): number {
  const item = ITEMS[id]
  if (!item || !Number.isFinite(n) || n <= 0) return 0
  const s = G()
  const have = s.stash[id] ?? 0
  const take = Math.min(have, Math.floor(n))
  if (take <= 0) return 0
  const nextStash = { ...s.stash }
  if (have - take <= 0) delete nextStash[id]
  else nextStash[id] = have - take
  useGame.setState({ stash: nextStash })
  addItem(id, take, true)
  return take
}

/** Складывает все ремесленные материалы/компоненты из рюкзака в домашний ящик. */
export function stashDepositMaterials(): number {
  const inv = { ...G().inventory }
  let moved = 0
  for (const [id, n] of Object.entries(inv)) {
    if (ITEMS[id]?.cat === 'component' && n > 0) moved += stashPut(id, n)
  }
  if (moved > 0) G().note(`Материалы убраны в личный ящик (${moved} шт.)`, 'good')
  return moved
}

/** Переключает ожидание компаньона в квартире игрока. */
export function setCompanionHome(stayHome: boolean): boolean {
  const s = G()
  if (!s.companion.active) return false
  setFlag('kira_home', stayHome)
  if (stayHome) setFlag('kira_wait', false)
  else setFlag('kira_wait', false)
  return stayHome
}
