import { HARBORS } from '../../harbor/layout'
export interface BoatSave {
  pos: [number, number, number]
  rotation: [number, number, number, number]
  occupied: boolean
  moored: boolean
  port: number
  cameraMode: 'cockpit' | 'chase'
  velocity?: [number, number, number]
  angularVelocity?: [number, number, number]
}
const validMotion = (v: unknown, limit: number) =>
  v === undefined || (Array.isArray(v) && v.length === 3 && v.every(Number.isFinite) && Math.hypot(...v) <= limit)
export function validBoatSave(s: unknown): s is BoatSave {
  const b = s as BoatSave
  return (
    !!b &&
    Array.isArray(b.pos) &&
    b.pos.length === 3 &&
    b.pos.every((n) => Number.isFinite(n) && Math.abs(n) < 1e6) &&
    Array.isArray(b.rotation) &&
    b.rotation.length === 4 &&
    b.rotation.every(Number.isFinite) &&
    Math.abs(Math.hypot(...b.rotation) - 1) < 0.01 &&
    typeof b.occupied === 'boolean' &&
    typeof b.moored === 'boolean' &&
    Number.isInteger(b.port) &&
    b.port >= 0 &&
    b.port < HARBORS.length &&
    (b.cameraMode === 'cockpit' || b.cameraMode === 'chase') &&
    validMotion(b.velocity, 80) &&
    validMotion(b.angularVelocity, 20)
  )
}
