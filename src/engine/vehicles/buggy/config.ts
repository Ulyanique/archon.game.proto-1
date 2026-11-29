// Dimensional reference: Polaris RZR Trail 570 (not a licensed reproduction).
// https://www.indiapolaris.com/atv-ranger/rzr/rzr-trail-570/
// 2.73 × 1.27 × 1.752 m, wheelbase 1.96 m, 25-inch tyres, 452 kg dry, 45 hp.
export const BUGGY = {
  id: 'buggy:reception-9',
  // Dry reference + assumed 20 kg operating load; driver added only when occupied.
  mass: 472,
  driverMass: 80,
  wheelbase: 1.96,
  track: 1.05,
  wheelRadius: 0.3175,
  wheelWidth: 0.21,
  restLength: 0.24,
  travel: 0.13,
  stiffness: 44,
  compression: 4.4,
  relaxation: 5.8,
  maxForce: 6500,
  power: 33500,
  driveForce: 3400,
  maxSpeed: 22,
  reverseSpeed: 5,
  maxSteer: 0.53,
  serviceBrake: 55,
  parkBrake: 95,
  spawn: { x: 1.5, z: 68, yaw: 0 },
} as const
export const WHEELS = [
  [-BUGGY.track / 2, 0, BUGGY.wheelbase / 2],
  [BUGGY.track / 2, 0, BUGGY.wheelbase / 2],
  [-BUGGY.track / 2, 0, -BUGGY.wheelbase / 2],
  [BUGGY.track / 2, 0, -BUGGY.wheelbase / 2],
] as const
