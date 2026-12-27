import * as buggy from './buggy'
import * as boat from './boat/runtime'
import * as sub from './submarine/runtime'
import { BOAT } from './boat/config'
import { SUB } from './submarine/config'
import { SEA_LEVEL } from '../geography/region'
import { contactStrength, setWaterContacts, type WaterContact } from '../water/contacts'
export const isDriving = () => buggy.isDriving() || boat.isBoating() || sub.isSubmarineRide()
/** Герметичная кабина, где игрок дышит: подлодка. Катер и багги — на поверхности, там дыхание работает как обычно. */
export const isSealedCabin = () => sub.isSubmarineRide()
export const useVehicle = () => sub.exitSub() || boat.useBoat() || buggy.useBuggy()
export const stepVehicles = (dt: number) => {
  buggy.stepBuggy(dt)
  boat.stepBoat(dt)
  sub.stepSubmarine(dt)
}
export const syncVehicles = () => {
  buggy.syncBuggy()
  boat.syncBoat()
}
/** Единичный вектор горизонтальной скорости; нулевая скорость даёт нулевой вектор. */
function unitDir(v: { x: number; z: number }) {
  const l = Math.hypot(v.x, v.z)
  return l > 1e-6 ? { dx: v.x / l, dz: v.z / l } : { dx: 0, dz: 0 }
}
/** Корпуса на воде, которые оставляют пену. Подлодка даёт след только у поверхности, под водой пены нет. */
export function vehicleWaterContacts(): WaterContact[] {
  const out: WaterContact[] = []
  const b = boat.currentBoat()
  if (b) {
    const p = b.physics.body.translation(), v = b.physics.body.linvel()
    out.push({ x: p.x, z: p.z, radius: BOAT.length * 0.5, strength: contactStrength(Math.hypot(v.x, v.z), Math.abs(p.y - SEA_LEVEL) < 1.5), ...unitDir(v) })
  }
  const s = sub.currentSubmarine()
  if (s) {
    const p = s.physics.body.translation(), v = s.physics.body.linvel()
    out.push({ x: p.x, z: p.z, radius: SUB.radius * 1.5, strength: contactStrength(Math.hypot(v.x, v.z), Math.abs(p.y - SEA_LEVEL) < SUB.radius), ...unitDir(v) })
  }
  return out
}
export const renderVehicles = (alpha: number) => {
  setWaterContacts(vehicleWaterContacts())
  buggy.renderBuggy(alpha)
  boat.renderBoat(alpha)
  sub.renderSubmarine(alpha)
}
export const vehicleCamera: typeof buggy.vehicleCamera = (cam, alpha) => {
  buggy.vehicleCamera(cam, alpha)
  boat.boatCamera(cam, alpha)
  sub.submarineCamera(cam, alpha)
}
export const toggleVehicleCamera = () => boat.toggleBoatCamera() || buggy.toggleVehicleCamera()
export const vehicleHud = () => sub.submarineHud() ?? boat.boatHud() ?? buggy.vehicleHud()
export { toggleMooring, isBoating } from './boat/runtime'
export { startSubmarine, clearSubmarine } from './submarine/runtime'

export const toggleVehicleLights = () => buggy.toggleBuggyLights()
