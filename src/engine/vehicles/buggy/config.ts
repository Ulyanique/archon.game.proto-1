// Large two-seat desert buggy; dimensional analogue, not a licensed replica:
// Can-Am Maverick X3: 3.353 m long, 2.591 m wheelbase, 30-inch tyres;
// wide-track author variant (1.82 m), not the narrow 64-inch DS package.
// https://utvoffroadmag.com/utvs/can-am/2025-can-am-maverick-x3-ds-turbo-features-and-specs/
export const BUGGY = {
  id: 'buggy:reception-9',
  mass: 735, // ~701 kg dry analogue + authored operating load/guards
  driverMass: 80,
  wheelbase: 2.59,
  track: 1.53,
  wheelRadius: 0.381,
  wheelWidth: 0.28,
  restLength: 0.32,
  travel: 0.22,
  // Reference-mass-normalized Rapier coefficients: 32,340 N/m; 3,234/4,263 N·s/m.
  // physics.ts keeps these physical rates fixed when the driver mass is added.
  stiffness: 44,
  compression: 4.4,
  relaxation: 5.8,
  maxForce: 11000,
  power: 80000, // detuned utility tune, not the reference engine's peak output
  driveForce: 5200,
  maxSpeed: 26,
  reverseSpeed: 5,
  maxSteer: 0.74,
  serviceBrake: 85,
  parkBrake: 135,
  spawn: { x: 1.5, z: 68, yaw: 0 },
} as const
// Forward is +Z. The driver's LEFT is +X, not -X. Shared by mesh/seat/camera/egress.
const DRIVER_EYE = [0.4, 0.85, -0.26] as const
export const BUGGY_LAYOUT = {
  driverX: DRIVER_EYE[0],
  seatZ: DRIVER_EYE[2],
  eyeY: DRIVER_EYE[1],
  entryX: 0.94,
  exitX: 1.65,
  lamp: [0, 0.365, 1.655] as const,
  headlamps: [
    [-0.59, 0.365, 1.655],
    [0.59, 0.365, 1.655],
  ] as const,
  camera: { seat: DRIVER_EYE, chase: 6.5, anchor: 1.15 },
  chassis: [0.67, 0.19, 1.57] as const,
  // Essential cage tubes shared by render and capsule colliders.
  pillars: [
    { a: [-0.68, 0.04, 0.73], b: [-0.6, 1.05, 0.08], r: 0.037 },
    { a: [0.68, 0.04, 0.73], b: [0.6, 1.05, 0.08], r: 0.037 },
    { a: [-0.67, -0.08, -0.86], b: [-0.6, 1.05, -0.78], r: 0.04 },
    { a: [0.67, -0.08, -0.86], b: [0.6, 1.05, -0.78], r: 0.04 },
  ],
} as const
export const WHEELS = [
  [-BUGGY.track / 2, 0, BUGGY.wheelbase / 2],
  [BUGGY.track / 2, 0, BUGGY.wheelbase / 2],
  [-BUGGY.track / 2, 0, -BUGGY.wheelbase / 2],
  [BUGGY.track / 2, 0, -BUGGY.wheelbase / 2],
] as const
