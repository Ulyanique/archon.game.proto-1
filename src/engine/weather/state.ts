import { create } from 'zustand'
import type { StormPhase } from './front'

export type Shelter = 'open' | 'lee' | 'roof'
/** Погода в точке игрока. Пишет только StormRuntime, читают движение, выживание, противники и вид. */
export const weather = {
  /** Сила бури снаружи, 0–1. */
  storm: 0,
  /** Сколько её достаётся игроку с учётом укрытия, 0–1. */
  exposure: 0,
  dirX: 1,
  dirZ: 0,
  hot: false,
}
export function calmWeather() { Object.assign(weather, { storm: 0, exposure: 0, dirX: 1, dirZ: 0, hot: false }) }

/** Мгла скрывает: доля, на которую хуже видят и слышат. Лёгкий ветер не считается. */
export const stormCover = () => Math.max(0, Math.min(1, (weather.storm - 0.28) / 0.6))

/** Множитель скорости: навстречу буре идти тяжело, по ветру — чуть легче. */
export function windPace(x: number, z: number) {
  const along = x * weather.dirX + z * weather.dirZ
  return 1 + (along < 0 ? along * 0.34 : along * 0.06) * weather.exposure
}

interface StormHud {
  phase: StormPhase
  meters: number
  /** Секунд до прихода при обычном ходе времени. */
  seconds: number
  /** Откуда идёт. */
  from: string
  shelter: Shelter
  hot: boolean
}
export const useStorm = create<StormHud>(() => ({ phase: 'none', meters: 0, seconds: 0, from: '', shelter: 'open', hot: false }))
