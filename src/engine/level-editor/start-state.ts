import type { LevelStartState } from './document'

export const DEFAULT_LEVEL_START_STATE = { time: 9.5, power: 0.35, radiation: 0 }

export function resolveLevelSpawnYaw(spawnYaw?: number): number {
  return (spawnYaw ?? 0) * Math.PI / 180
}

export function resolveLevelStartState(startState?: LevelStartState) {
  return {
    time: startState?.time ?? DEFAULT_LEVEL_START_STATE.time,
    power: startState?.power ?? DEFAULT_LEVEL_START_STATE.power,
    radiation: startState?.radiation ?? DEFAULT_LEVEL_START_STATE.radiation,
  }
}
