import { hash2 } from '../../engine/noise'
import { ITEMS } from '../data'
import { G } from '../store'
import { type JobDef } from './types'

export const HUNT: [string, string][] = [
  ['hound', 'Гончаки у водокачки'],
  ['raider', 'Крысы на тракте'],
  ['sentry', 'Дрон над складом'],
  ['walker', 'Ходок у насыпи'],
]

export const GATHER: [string, string, number][] = [
  ['c_scrap', 'Металлолом на переплавку', 8],
  ['c_circuit', 'Платы для реле', 4],
  ['c_chem', 'Химикаты для клиники', 3],
  ['m_bandage', 'Бинты для караула', 5],
]

export const SCOUT: [string, string][] = [
  ['relay', 'Релейный узел'],
  ['hamlet', 'Дальняя стоянка'],
  ['raidcamp', 'Лагерь рейдеров'],
  ['ruin', 'Руины на востоке'],
]

/** Все заказы дня: 3 штуки, по одному на тип, стабильны в пределах игрового дня */
export function dailyJobs(): JobDef[] {
  const day = Math.floor(G().time / 24)
  const out: JobDef[] = []
  const pick = (arr: number, salt: number) => hash2(day * 977 + salt, arr, 41)
  const h = HUNT[Math.floor(pick(HUNT.length, 1) * HUNT.length) % HUNT.length]
  const hNeed = 2 + Math.floor(pick(3, 2) * 3)
  out.push({
    id: `hunt:${day}:${h[0]}`,
    title: h[1],
    desc: `Зачистить ${hNeed} целей: ${h[0] === 'hound' ? 'гончаки' : h[0] === 'raider' ? 'рейдеры' : h[0] === 'sentry' ? 'дроны' : 'ходоки'}. Боллард платит за головы, а не за разговоры.`,
    kind: 'hunt',
    target: h[0],
    need: hNeed,
    pay: 120 + hNeed * 45,
    xp: 80 + hNeed * 40,
    rep: 4,
    repFaction: 'settlers',
  })
  const g = GATHER[Math.floor(pick(GATHER.length, 3) * GATHER.length) % GATHER.length]
  out.push({
    id: `gather:${day}:${g[0]}`,
    title: g[1],
    desc: `Принести ${g[2]} × ${ITEMS[g[0]].name}. Оскар выдаёт заказ от лица лавки: платит сразу, вопросы не задаёт.`,
    kind: 'gather',
    target: g[0],
    need: g[2],
    pay: 90 + g[2] * 22,
    xp: 60 + g[2] * 15,
    rep: 3,
    repFaction: 'settlers',
  })
  const s = SCOUT[Math.floor(pick(SCOUT.length, 4) * SCOUT.length) % SCOUT.length]
  out.push({
    id: `scout:${day}:${s[0]}`,
    title: `Разведка: ${s[1]}`,
    desc: `Дойти и осмотреться: ${s[1].toLowerCase()}. Отметка на карте появится только после визита — Талия не любит догадки.`,
    kind: 'scout',
    target: s[0],
    need: 1,
    pay: 150,
    xp: 120,
    rep: 5,
    repFaction: 'settlers',
  })
  return out
}
