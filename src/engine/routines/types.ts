export type RoutineAction = 'wait' | 'inspect' | 'sort' | 'lift'

export interface RoutineStop {
  x: number
  z: number
  y?: number
  yaw: number
  seconds: number
  action: RoutineAction
  cargo?: boolean
}

export interface RoutineDef {
  id: string
  speed: number
  stops: readonly RoutineStop[]
}

export interface RoutineWalker {
  pos: { x: number; y?: number; z: number }
  walkTo(x: number, z: number, speed: number, dt: number, stop: number, fly?: boolean, precise?: boolean, ty?: number): boolean
  move(x: number, z: number, speed: number, dt: number): void
  turnTo(yaw: number, dt: number, rate: number): void
}
