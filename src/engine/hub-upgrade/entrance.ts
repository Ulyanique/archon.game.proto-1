import type { HubContext } from './context'

/** A rigid vertical-lift leaf travels from 0..3.2 to 3.1..6.3 m.
 * Keep the old supports/colliders and IDs; add the upper guide tower outside the lane.
 */
export function upgradeEntrance({ out, box }: HubContext) {
  for (const s of out) {
    if (s.k === 'kit' && s.kind === 'sign-gate') s.z = 50.72
    if (s.k === 'box' && s.z === 50 && s.y === 4.35 && Math.abs(s.x) === 5.9) s.sx = 0.7
    if (s.k !== 'box' || s.z !== 50 || s.x !== 0) continue
    // Fixed fascia is in FRONT of the sliding plane, never through it.
    if (s.y === 3.6 && s.mat === 'hazard') Object.assign(s, { z: 50.5, sz: 0.28 })
    if (s.y === 4.5 && s.sx === 12.6) Object.assign(s, { z: 50.5, sz: 0.32 })
    if (s.y === 4.15 && s.sx === 11.2) Object.assign(s, { z: 50.5, sz: 0.28 })
  }
  // Explicit namespace: additions never advance the existing hub:detail serial.
  let n = 0
  const detail = (x: number, y: number, z: number, sx: number, sy: number, sz: number, material: string) =>
    box(x, y, z, sx, sy, sz, material, { solid: false, id: `hub:entrance:${n++}` })
  for (const side of [-1, 1]) {
    const x = side * 5.9
    detail(x, 5.38, 50, 0.55, 2.36, 1.1, 'metal')
    detail(x, 4.22, 50.57, 0.66, 0.32, 0.06, 'dark') // bolted splice over old post
    for (const dx of [-0.21, 0.21]) for (const y of [4.12, 4.32]) detail(x + dx, y, 50.615, 0.065, 0.065, 0.04, 'metal')
    // Two channel lips capture each edge/roller; clear of the 11 m opening.
    for (const dz of [-0.26, 0.26]) detail(side * 5.56, 3.3, 50 + dz, 0.16, 6.5, 0.07, 'dark')
    detail(side * 5.66, 3.3, 50, 0.06, 6.5, 0.58, 'metal')
    detail(x, 6.83, 50, 0.66, 0.34, 0.82, 'dark') // enclosed chain-drive head
    detail(x, 6.58, 50, 0.88, 0.16, 1.26, 'metal')
    // Short wall returns close the visible fence/post connection without narrowing the gate.
    detail(side * 6.38, 1.4, 49.63, 0.46, 2.8, 0.58, 'metal')
  }
  detail(0, 6.54, 50, 12.6, 0.3, 0.8, 'metal')
  detail(0, 6.74, 50, 12.85, 0.1, 1.02, 'dark') // rain cap above the drive beam
}
