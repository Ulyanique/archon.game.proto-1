import type { Land } from '../lands'
import type { StormBearing } from './ambience/storm-roar'
import type { Space } from './synth/space'

export interface AudioState {
  threat: number
  combat: boolean
  night: number
  rad: number
  /** Procedural outdoor storm intensity, from 0 to 1. */
  storm?: number
  /** Откуда слышна буря открытого мира; null — её нет или она слишком далеко. */
  stormBearing?: StormBearing | null
  indoor: boolean
  /** Ландшафт под игроком; без него звуков местности нет. */
  land?: Land
  /** Что вокруг: от этого зависит отзвук. Без него — комната или открытое место. */
  space?: Space
  /** A room-specific acoustic cue for the player's apartment. */
  homeRoom?: 'bedroom' | 'bathroom'
  homeShower?: boolean
  zone: 'wild' | 'settlement' | 'archon'
  hp: number
  moving: boolean
  /** Optional level-scoped soundtrack mix; omitted values preserve player settings. */
  musicEnabled?: boolean
  musicVolume?: number
  ambienceVolume?: number
}

/** Громкости слоёв окружения. Вынесено из класса, чтобы покрывать тестами без WebAudio. */
export function ambienceLevels(st: AudioState): {
  drone: number
  pad: number
  arch: number
  sub: number
  wind: number
  hum: number
  voices: number
  metal: number
} {
  const inSet = st.zone === 'settlement',
    inArch = st.zone === 'archon'
  // Лёгкий ветер уже есть в основе; буря слышна и через стены.
  const gale = Math.max(0, (st.storm ?? 0) - 0.3)
  const crowd = inSet && !st.indoor ? (st.night > 0.5 ? 0.012 : 0.045) * (st.combat ? 0.3 : 1) : 0
  return {
    drone: st.combat ? 0.22 : 0.035 + st.threat * 0.1 + (inArch ? 0.05 : 0),
    pad: inSet && !st.combat ? 0.07 * (1 - st.night * 0.4) : 0,
    arch: inArch ? 0.05 + st.threat * 0.05 : 0,
    sub: Math.max(st.threat * 0.5, st.combat ? 0.5 : 0, st.hp < 0.3 ? 0.35 : 0),
    wind: (st.indoor ? 0.01 : 0.07 + st.night * 0.03 + st.rad * 0.04) + gale * (st.indoor ? 0.035 : 0.2),
    hum: st.indoor ? 0.05 : inSet ? 0.012 : 0.004,
    voices: crowd,
    metal: inSet && !st.combat ? 0.012 : 0,
  }
}
