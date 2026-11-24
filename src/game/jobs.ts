// Доска работ в хабе: повторяемые заказы на день.
// Набор заказов детерминирован игровым днём, поэтому «мир» не сбрасывается при загрузке.
import { G, useGame } from './store'
import { count, adjustRep, gainXp, removeItem, setFlag, flag } from './logic'
import { hash2 } from '../engine/noise'
import { CHUNK, siteForCell, SITE_CELL } from '../engine/terrain'
import { ITEMS } from './data'

export type JobKind = 'hunt' | 'gather' | 'scout'

export interface JobDef {
  id: string
  title: string
  desc: string
  kind: JobKind
  /** цель: тип врага / предмет / тип сайта */
  target: string
  need: number
  pay: number
  xp: number
  rep: number
  repFaction: 'settlers' | 'cult' | 'machines' | 'raiders'
}

export interface JobInstance { def: JobDef; accepted: boolean; done: boolean; base: number }

const HUNT: [string, string][] = [
  ['hound', 'Гончаки у водокачки'], ['raider', 'Крысы на тракте'], ['sentry', 'Дрон над складом'], ['walker', 'Ходок у насыпи'],
]
const GATHER: [string, string, number][] = [
  ['c_scrap', 'Металлолом на переплавку', 8], ['c_circuit', 'Платы для реле', 4], ['c_chem', 'Химикаты для клиники', 3], ['m_bandage', 'Бинты для караула', 5],
]
const SCOUT: [string, string][] = [['relay', 'Релейный узел'], ['hamlet', 'Дальняя стоянка'], ['raidcamp', 'Лагерь рейдеров'], ['ruin', 'Руины на востоке']]

/** Все заказы дня: 3 штуки, по одному на тип, стабильны в пределах игрового дня */
export function dailyJobs(): JobDef[] {
  const day = Math.floor(G().time / 24)
  const out: JobDef[] = []
  const pick = (arr: number, salt: number) => hash2(day * 977 + salt, arr, 41)
  const h = HUNT[Math.floor(pick(HUNT.length, 1) * HUNT.length) % HUNT.length]
  const hNeed = 2 + Math.floor(pick(3, 2) * 3)
  out.push({
    id: `hunt:${day}:${h[0]}`, title: h[1], desc: `Зачистить ${hNeed} целей: ${h[0] === 'hound' ? 'гончаки' : h[0] === 'raider' ? 'рейдеры' : h[0] === 'sentry' ? 'дроны' : 'ходоки'}. Боллард платит за головы, а не за разговоры.`,
    kind: 'hunt', target: h[0], need: hNeed, pay: 120 + hNeed * 45, xp: 80 + hNeed * 40, rep: 4, repFaction: 'settlers',
  })
  const g = GATHER[Math.floor(pick(GATHER.length, 3) * GATHER.length) % GATHER.length]
  out.push({
    id: `gather:${day}:${g[0]}`, title: g[1], desc: `Принести ${g[2]} × ${ITEMS[g[0]].name}. Оскар выдаёт заказ от лица лавки: платит сразу, вопросы не задаёт.`,
    kind: 'gather', target: g[0], need: g[2], pay: 90 + g[2] * 22, xp: 60 + g[2] * 15, rep: 3, repFaction: 'settlers',
  })
  const s = SCOUT[Math.floor(pick(SCOUT.length, 4) * SCOUT.length) % SCOUT.length]
  out.push({
    id: `scout:${day}:${s[0]}`, title: `Разведка: ${s[1]}`, desc: `Дойти и осмотреться: ${s[1].toLowerCase()}. Отметка на карте появится только после визита — Талия не любит догадки.`,
    kind: 'scout', target: s[0], need: 1, pay: 150, xp: 120, rep: 5, repFaction: 'settlers',
  })
  return out
}

/** Состояние доски: принятые заказы (id → база прогресса) */
export function jobState(): Record<string, number> {
  return (G().flags.jobs as Record<string, number> | undefined) ?? {}
}

export function acceptJob(def: JobDef) {
  const st = jobState()
  if (st[def.id] !== undefined) return
  const base = def.kind === 'hunt' ? G().stats.kills : 0
  useGame.setState((s) => ({ flags: { ...s.flags, jobs: { ...st, [def.id]: base } } }))
  G().note(`Заказ принят: ${def.title}`, 'good')
}

export function jobProgress(def: JobDef): number {
  const base = jobState()[def.id]
  if (base === undefined) return 0
  if (def.kind === 'hunt') return Math.min(def.need, Math.max(0, G().stats.kills - base))
  if (def.kind === 'gather') return Math.min(def.need, count(def.target))
  return isScouted(def.target) ? 1 : 0
}

export function isScouted(target: string): boolean { return !!flag('scouted:' + target) }

/** Отметка «я был здесь» — вызывается при взаимодействии с сайтом нужного типа */
export function markScouted(type: string) {
  if (['relay', 'raidcamp', 'hamlet', 'ruin', 'camp', 'bunker', 'outpost', 'lab'].includes(type)) setFlag('scouted:' + type)
}

export function canClaim(def: JobDef): boolean { return jobState()[def.id] !== undefined && jobProgress(def) >= def.need }

export function claimJob(def: JobDef) {
  if (!canClaim(def)) return
  if (def.kind === 'gather') { if (count(def.target) < def.need) return; removeItem(def.target, def.need) }
  const st = { ...jobState() }; delete st[def.id]
  useGame.setState((s) => ({ money: s.money + def.pay, flags: { ...s.flags, jobs: st } }))
  gainXp(def.xp)
  adjustRep(def.repFaction, def.rep)
  G().note(`Заказ выполнен: ${def.title} (+${def.pay} кр., +${def.xp} XP)`, 'good')
}

/** Сайты нужного типа — для подсказки «куда идти» */
export function scoutHint(target: string): string {
  const P = G().pose
  let best: { x: number; z: number } | null = null
  let bd = Infinity
  for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
    const s = siteForCell(Math.floor(P.x / SITE_CELL) + i, Math.floor(P.z / SITE_CELL) + j)
    if (!s || s.type !== target) continue
    const d = Math.hypot(s.x - P.x, s.z - P.z)
    if (d < bd) { bd = d; best = s }
  }
  if (!best) return 'цель не найдена поблизости — уходите дальше от хаба'
  return `ближайший ориентир — ${Math.round(bd)} м (сектор ${Math.floor(best.x / CHUNK)},${Math.floor(best.z / CHUNK)})`
}

/** Сколько бонусных очков даст заказ (для UI) */
export function jobRewardLine(def: JobDef): string {
  return `${def.pay} кр. · ${def.xp} XP · +${def.rep} репутации`
}
