import { std } from '../../models/primitives'
// Powder-coated panels, phosphate chassis, machined hardware and woven restraints.
// No plank/noise texture scaled across an entire vehicle panel.
export const buggySurfaces = {
  frame: std('#252c2b', { m: 0.62, r: 0.57 }),
  paint: std('#64734b', { m: 0.3, r: 0.5 }),
  alloy: std('#9ba7a5', { m: 0.75, r: 0.35 }),
  rubber: std('#191d1c', { m: 0, r: 0.94 }),
  upholstery: std('#343b35', { m: 0, r: 0.97 }),
  restraint: std('#bd8d38', { m: 0.05, r: 0.82 }),
}
