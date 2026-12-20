interface PhysicsCoverage {
  physicsCoverageReady(x: number, z: number, radius: number, dx: number, dz: number): boolean
  ensurePhysicsCoverage(x: number, z: number, radius: number, dx: number, dz: number): number
}

/** Cold creation / dormant return may wait before simulation starts. Once active,
 * complete missing immediate collision data BEFORE a step instead of freezing a
 * real trajectory. No body/pose/velocity access; this module only manages readiness.
 */
export class VehiclePhysicsContinuity {
  constructor(private started = false) {}
  reset() {
    this.started = false
  }
  ready(world: PhysicsCoverage, x: number, z: number, radius: number, dx: number, dz: number) {
    if (!world.physicsCoverageReady(x, z, radius, dx, dz)) {
      if (!this.started) return false
      world.ensurePhysicsCoverage(x, z, radius, dx, dz)
    }
    this.started = true
    return true
  }
}
