import { HUB_BUILDINGS, rotateXZ } from '../hub-layout'
import { type RoutineAction, type RoutineDef, type RoutineStop } from './types'

export const clinic = HUB_BUILDINGS.find((b) => b.name === 'clinic')!

export const court = (x: number, z: number, yaw: number, seconds: number, action: RoutineAction): RoutineStop => {
  const [px, pz] = rotateXZ(x, z, 18, 18, clinic.angle)
  return { x: px, z: pz, yaw: yaw + clinic.angle, seconds, action }
}

export const HUB_ROUTINES: Readonly<Record<string, RoutineDef>> = {
  ivonne: {
    id: 'clinic-round',
    speed: 1.25,
    stops: [
      court(9, 10, 0, 0, 'wait'),
      court(18.5, 9.4, 0, 0, 'wait'),
      court(20.7, 12.4, 0, 17, 'inspect'),
      court(15.2, 9.4, Math.PI, 13, 'inspect'),
    ],
  },
  ruth: { id: 'clinic-wait', speed: 0.95, stops: [court(14.4, 9.4, Math.PI, 8, 'wait'), court(13.5, 10.8, Math.PI, 26, 'wait')] },
  tim: {
    id: 'market-supply',
    speed: 1.35,
    stops: [
      { x: -19.7, z: 17.6, yaw: 2.25, seconds: 3, action: 'lift', cargo: true },
      { x: -19.7, z: 20.2, yaw: 0, seconds: 0, action: 'wait' },
      { x: -8.2, z: 23.3, yaw: 0, seconds: 3, action: 'lift', cargo: false },
      { x: -19.7, z: 20.2, yaw: -Math.PI / 2, seconds: 0, action: 'wait' },
    ],
  },
  oskar: {
    id: 'market-sort',
    speed: 1,
    stops: [
      { x: -14, z: 16.3, yaw: 0, seconds: 20, action: 'sort' },
      { x: -14.7, z: 16.1, yaw: 0, seconds: 8, action: 'inspect' },
    ],
  },
}
