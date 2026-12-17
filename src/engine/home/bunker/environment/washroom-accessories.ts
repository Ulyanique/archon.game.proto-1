import { BUNKER_FLOOR } from '../geometry'
import type { BunkerGeometry } from '../geometry'

/** Repeated toiletries and a shared towel rail make the communal shower block feel operational. */
export function buildBunkerWashroomAccessories(g: BunkerGeometry) {
  for (let stall = 0; stall < 2; stall++) {
    const x = 11.15 + stall * 1.55
    const shelfY = BUNKER_FLOOR + 1.48
    const shelfZ = 1.42

    // A shallow stainless ledge is fixed to the tiled back wall; the bottles stay inside each stall.
    g.box(`bunker:shower-stall-${stall + 1}:toiletry-shelf`, 'metal', [0.7, 0.045, 0.19], [x, shelfY, shelfZ])
    for (const side of [-1, 1])
      g.box(`bunker:shower-stall-${stall + 1}:toiletry-bracket:${side}`, 'dark', [0.045, 0.16, 0.045], [x + side * 0.26, shelfY - 0.09, shelfZ - 0.04])

    for (const [index, offset, material] of [
      ['shampoo', -0.2, 'green'],
      ['soap', 0, 'bathTile'],
      ['rinse', 0.2, 'orange'],
    ] as const) {
      const bottleX = x + offset
      g.cylinder(`bunker:shower-stall-${stall + 1}:bottle:${index}`, 0.045, 0.17, [bottleX, shelfY + 0.105, shelfZ], material)
      g.cylinder(`bunker:shower-stall-${stall + 1}:bottle-cap:${index}`, 0.025, 0.035, [bottleX, shelfY + 0.207, shelfZ], 'dark')
      g.box(`bunker:shower-stall-${stall + 1}:bottle-label:${index}`, 'metal', [0.045, 0.055, 0.012], [bottleX, shelfY + 0.105, shelfZ + 0.044])
    }
  }

  // A shared rail and folded spare towels sit by the laundry machine, outside the shower curtain line.
  const railX = 17.0
  const railY = BUNKER_FLOOR + 1.62
  const railZ = 5.35
  g.box('bunker:washroom:towel-rail:mount', 'dark', [0.07, 0.1, 0.92], [railX, railY - 0.18, railZ])
  g.cylinder('bunker:washroom:towel-rail', 0.025, 0.84, [railX - 0.07, railY, railZ], 'metal', [Math.PI / 2, 0, 0])
  for (const [index, z] of [5.08, 5.35, 5.62].entries()) {
    g.box(`bunker:washroom:folded-towel:${index + 1}`, index === 1 ? 'bathTile' : 'green', [0.12, 0.24, 0.22], [railX - 0.08, railY - 0.15, z])
    g.box(`bunker:washroom:towel-fold:${index + 1}`, 'metal', [0.012, 0.025, 0.18], [railX - 0.015, railY - 0.15, z])
  }
}
