import type { EventKind } from '../../game/events'
export interface SpawnedEvent {
  kind: EventKind
  x: number
  z: number
}
export interface EventBuildContext {
  cx: number
  cz: number
  gy: number
  ck: string
}
