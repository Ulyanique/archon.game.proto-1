import { label } from '../../../assemblies/label'
import { BUNKER_FLOOR } from '../geometry'
import type { BunkerGeometry } from '../geometry'

/** Hangers, bolted flanges and a labeled service hatch make the exposed air trunk maintainable. */
export function buildBunkerVentDuctHardware(g: BunkerGeometry) {
  const ductY = BUNKER_FLOOR + 2.72
  const ductZ = 8.55

  // Repeated drop rods and saddle straps carry the trunk from the reinforced ceiling.
  for (const [index, x] of [7.2, 10.8, 14.4, 18.0, 21.6, 25.0].entries()) {
    g.box(`bunker:vent-hanger:rod:${index + 1}`, 'dark', [0.045, 0.39, 0.045], [x, BUNKER_FLOOR + 3.105, ductZ])
    g.box(`bunker:vent-hanger:saddle:${index + 1}`, 'metal', [0.12, 0.045, 0.56], [x, BUNKER_FLOOR + 2.96, ductZ])
    for (const side of [-1, 1])
      g.cylinder(`bunker:vent-hanger:bolt:${index + 1}:${side}`, 0.024, 0.028, [x, BUNKER_FLOOR + 2.94, ductZ + side * 0.21], 'orange')
  }

  // Raised collars and exposed bolt heads divide the long sheet-metal run into serviceable sections.
  for (const [index, x] of [9.0, 15.0, 21.0].entries()) {
    g.box(`bunker:vent-flange:collar:${index + 1}`, 'dark', [0.065, 0.48, 0.48], [x, ductY, ductZ])
    for (const y of [-0.16, 0.16])
      for (const side of [-1, 1])
        g.cylinder(`bunker:vent-flange:bolt:${index + 1}:${y}:${side}`, 0.025, 0.028, [x, ductY + y, ductZ + side * 0.245], 'metal', [Math.PI / 2, 0, 0])
  }

  // A small side-facing access cover sits above head height, away from the radio and cable tray.
  const hatchX = 16.65
  const hatchZ = ductZ + 0.255
  g.box('bunker:vent-service-hatch:frame', 'dark', [0.82, 0.38, 0.055], [hatchX, ductY, hatchZ])
  g.box('bunker:vent-service-hatch:cover', 'metal', [0.72, 0.28, 0.025], [hatchX, ductY, hatchZ + 0.041])
  g.box('bunker:vent-service-hatch:label', label('ФИЛЬТР'), [0.52, 0.13, 0.018], [hatchX, ductY, hatchZ + 0.062])
  for (const xSide of [-0.31, 0.31])
    for (const ySide of [-0.105, 0.105])
      g.cylinder(`bunker:vent-service-hatch:fastener:${xSide}:${ySide}`, 0.018, 0.02, [hatchX + xSide, ductY + ySide, hatchZ + 0.064], 'dark', [Math.PI / 2, 0, 0])
}
