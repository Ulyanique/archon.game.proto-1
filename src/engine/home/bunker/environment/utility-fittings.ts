import { label } from '../../../assemblies/label'
import { BUNKER_FLOOR } from '../geometry'
import type { BunkerGeometry } from '../geometry'

/** Serviceable joints, gauges and wall anchors make the plant pipes read as a working system. */
export function buildBunkerUtilityFittings(g: BunkerGeometry) {
  for (const z of [2.7, 4.6, 6.5]) {
    for (const [line, x, y, accent] of [
      ['cold', 18.1, 1.65, 'green'],
      ['hot', 18.5, 1.5, 'orange'],
    ] as const) {
      g.box(`bunker:pipe-clamp:${line}:${z}`, 'metal', [0.14, 0.16, 0.13], [x, BUNKER_FLOOR + y, z])
      for (const side of [-1, 1])
        g.cylinder(`bunker:pipe-clamp-bolt:${line}:${z}:${side}`, 0.026, 0.035, [x + side * 0.09, BUNKER_FLOOR + y, z], accent, [0, 0, Math.PI / 2])
    }
  }

  // A pressure dial sits on the forward face of the reserve tank, beside the printed label.
  g.cylinder('bunker:water-pressure-gauge:bezel', 0.17, 0.045, [19.0, BUNKER_FLOOR + 1.42, 3.055], 'dark', [Math.PI / 2, 0, 0])
  g.cylinder('bunker:water-pressure-gauge:face', 0.135, 0.05, [19.0, BUNKER_FLOOR + 1.42, 3.09], 'bathTile', [Math.PI / 2, 0, 0])
  g.box('bunker:water-pressure-gauge:needle', 'orange', [0.014, 0.095, 0.012], [19.0, BUNKER_FLOOR + 1.43, 3.12], [0, 0, -0.48])
  g.box('bunker:water-pressure-gauge:caption', label('ДАВЛЕНИЕ'), [0.68, 0.12, 0.025], [19.0, BUNKER_FLOOR + 1.73, 3.035])

  // Wall anchors and cantilever brackets carry both runs above the plant-room service walk.
  for (const [id, x, y] of [['cold', 18.1, 1.65], ['hot', 18.5, 1.5]] as const) {
    for (const z of [2.7, 4.6, 6.5]) {
      g.box(`bunker:pipe-wall-anchor:${id}:${z}`, 'dark', [0.08, 0.28, 0.22], [17.67, BUNKER_FLOOR + y, z])
      g.box(`bunker:pipe-bracket:${id}:${z}`, 'metal', [x - 17.67, 0.055, 0.055], [(x + 17.67) / 2, BUNKER_FLOOR + y, z])
    }
  }
}
