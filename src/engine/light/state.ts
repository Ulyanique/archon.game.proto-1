import { create } from 'zustand'

/** Круг, в который не заходят светобоязливые твари. */
export const SAFE_RADIUS = 6.5
/** Свет у игрока. Пишет `exposure.ts`, читают восприятие, повадки зверей и HUD. */
export const playerLight = {
  /** 0 — темнота, 1 — день. `null`: ещё не считали (сцена редактора, тест) — действует общее правило ночи. */
  level: null as number | null,
  /** Вокруг темно без ламп: ночь, подземелье. */
  dark: false,
}
/** Горящие фонари: только положение, без устройства модели. */
export const litLanterns: { x: number; y: number; z: number }[] = []

export type Visibility = 'dark' | 'dim' | 'lit'
export const visibilityOf = (level: number): Visibility => (level < 0.3 ? 'dark' : level < 0.62 ? 'dim' : 'lit')
export const useLight = create<{ visibility: Visibility; crouch: boolean }>(() => ({ visibility: 'lit', crouch: false }))

/** Насколько дальность зрения противника зависит от света у игрока. */
export const sightInLight = (level: number | null, night: number) => (level === null ? 1 - night * 0.28 : 0.5 + 0.5 * level)

export function resetLight() {
  playerLight.level = null
  playerLight.dark = false
  litLanterns.length = 0
  useLight.setState({ visibility: 'lit', crouch: false })
}
