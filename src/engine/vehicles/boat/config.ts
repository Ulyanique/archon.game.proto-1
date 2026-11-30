import { berth } from '../../harbor/layout'
// Scale reference: 2021 Lund WC-16, 16 ft 2 in (4.9276 m), beam 72 in (1.8288 m),
// hull 325/335 lb (147.4/152.0 kg). Procedural analogue, not a licensed replica.
// https://www.rapidmarine.com/inventory/2021-lund-wc-16-28126329b
// Motor/gear/fuel mass and hydrodynamic coefficients below are authored assumptions.
export const BOAT = {
  id: 'boat:coastal-work',
  length: 4.9276,
  beam: 1.8288,
  mass: 252,
  driverMass: 80,
  power: 14900,
  thrust: 1200,
  spawn: berth(),
  seat: [0.24, 1.0, -1.1] as [number, number, number],
}
export const FLOATS = [-1.5, 0, 1.5].flatMap((z) =>
  [-0.52, 0.52].map((x) => ({ x, z, y: -0.35, area: z > 0 ? 0.24 : z < 0 ? 0.34 : 0.38 })),
)
