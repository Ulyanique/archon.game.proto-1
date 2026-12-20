import * as buggy from './buggy'
import * as boat from './boat/runtime'
export const isDriving = () => buggy.isDriving() || boat.isBoating()
export const useVehicle = () => boat.useBoat() || buggy.useBuggy()
export const stepVehicles = (dt: number) => {
  buggy.stepBuggy(dt)
  boat.stepBoat(dt)
}
export const syncVehicles = () => {
  buggy.syncBuggy()
  boat.syncBoat()
}
export const renderVehicles = (alpha: number) => {
  buggy.renderBuggy(alpha)
  boat.renderBoat(alpha)
}
export const vehicleCamera: typeof buggy.vehicleCamera = (cam, alpha) => {
  buggy.vehicleCamera(cam, alpha)
  boat.boatCamera(cam, alpha)
}
export const toggleVehicleCamera = () => boat.toggleBoatCamera() || buggy.toggleVehicleCamera()
export const vehicleHud = () => boat.boatHud() ?? buggy.vehicleHud()
export { toggleMooring, isBoating } from './boat/runtime'

export const toggleVehicleLights = () => buggy.toggleBuggyLights()
