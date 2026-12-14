import { X } from '../../ctx'
import { buildKitchenUnit } from '../props'
import { addBunkerLamp } from './lighting'
import { BUNKER_FLOOR } from './geometry'
import type { BunkerGeometry } from './geometry'
import type { objs } from '../../interact/registry'
type ChunkObjects = ReturnType<typeof objs>

export function buildBunkerGalley(g: BunkerGeometry, O: ChunkObjects) {
  // Shared mess hall: one large galley and communal seating for the whole crew.
  g.box('bunker:mess-table', 'wood', [4.6, 0.12, 1.05], [6.35, BUNKER_FLOOR + 0.82, 5.55])
  for (const x of [4.25, 6.35, 8.45]) g.box('bunker:mess-table-leg', 'dark', [0.09, 0.78, 0.09], [x, BUNKER_FLOOR + 0.4, 5.55])
  for (const z of [4.62, 6.48]) {
    g.box('bunker:bench-seat', 'wood', [4.2, 0.14, 0.34], [6.35, BUNKER_FLOOR + 0.48, z])
    for (const x of [4.45, 8.25]) g.box('bunker:bench-leg', 'metal', [0.07, 0.46, 0.07], [x, BUNKER_FLOOR + 0.23, z])
  }
  g.box('bunker:ration-rack-frame', 'metal', [0.12, 1.85, 2.0], [2.75, BUNKER_FLOOR + 0.93, 5.0])
  for (const y of [0.5, 1.0, 1.5]) g.box('bunker:ration-rack-shelf', 'wood', [0.38, 0.06, 1.85], [2.98, BUNKER_FLOOR + y, 5.0])
  const kitchen = buildKitchenUnit()
  kitchen.position.set(5.2, BUNKER_FLOOR, 2.6)
  kitchen.name = 'bunker:shared-kitchen'
  X.scene.add(kitchen)
  O.meshes.push(kitchen)
  addBunkerLamp(g, 'mess', 5.6, 3.1, 3.8, 7.5)
  addBunkerLamp(g, 'commons', 8.4, 6.2, 2.8, 6.5)

}
