import * as buggy from './buggy'
import * as boat from './boat/runtime'
import * as sub from './submarine/runtime'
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
export const renderVehicles = (alpha: number) => {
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
