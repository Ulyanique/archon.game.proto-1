import type { BuildingContext } from './context'
export function buildRoof(ctx: BuildingContext) {
  const { b, clinic, wallMat, box, add } = ctx
  // Форма крыши зависит от назначения: администрация — парапет, остальные — скаты.
  if (b.name !== 'admin') {
    const rise = b.name === 'chapel' ? 2.1 : b.name === 'barracks' ? 1.3 : 0.8
    for (const sign of [-1, 1])
      box(
        b.x + (sign * b.w) / 4,
        b.h + 0.3 + rise / 2,
        b.z,
        Math.hypot(b.w / 2 + 0.5, rise),
        0.14,
        b.d + 1.1,
        clinic ? 'clinicTrim' : 'rust',
        { rz: -sign * Math.atan2(rise, b.w / 2 + 0.5) },
      )
    box(b.x, b.h + rise + 0.32, b.z, 0.25, 0.15, b.d + 1.3, 'metal', { solid: false })
    for (const side of [-1, 1]) add({ k: 'gable', x: b.x, y: b.h + 0.3, z: b.z + (side * b.d) / 2, w: b.w, h: rise, mat: wallMat })
  } else for (const sign of [-1, 1]) box(b.x + (sign * b.w) / 2, b.h + 0.45, b.z, 0.35, 0.7, b.d + 0.6, 'concrete2')
}
