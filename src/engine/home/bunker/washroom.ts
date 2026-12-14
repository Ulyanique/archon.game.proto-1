import * as THREE from 'three'
import { X } from '../../ctx'
import { label } from '../../assemblies/label'
import { buildBathroomFixtures } from '../props'
import { createHomeShowerFlow } from '../fixtures/shower-flow'
import { addBunkerLamp } from './lighting'
import { BUNKER_FLOOR } from './geometry'
import type { BunkerGeometry } from './geometry'
import type { objs } from '../../interact/registry'
type ChunkObjects = ReturnType<typeof objs>

export function buildBunkerWashroom(g: BunkerGeometry, O: ChunkObjects): THREE.Group {
  // Shared washroom: two screened shower stalls plus the common sink, WC and laundry fixture.
  for (let i = 0; i < 2; i++) {
    const x = 11.15 + i * 1.55
    g.box(`bunker:shower-stall-${i + 1}:pan`, 'metal', [1.32, 0.08, 1.8], [x, BUNKER_FLOOR + 0.04, 2.0])
    g.box(`bunker:shower-stall-${i + 1}:back`, 'bathTile', [1.32, 2.15, 0.1], [x, BUNKER_FLOOR + 1.075, 1.1])
    for (const side of [-1, 1]) g.box(`bunker:shower-stall-${i + 1}:divider`, 'bathTile', [0.09, 1.9, 1.8], [x + side * 0.66, BUNKER_FLOOR + 0.95, 2.0])
    g.box(`bunker:shower-stall-${i + 1}:curtain`, 'glass', [1.2, 1.92, 0.035], [x, BUNKER_FLOOR + 0.96, 2.88])
    g.cylinder(`bunker:shower-stall-${i + 1}:riser`, 0.035, 1.65, [x, BUNKER_FLOOR + 2.02, 0.72], 'metal')
    g.cylinder(`bunker:shower-stall-${i + 1}:head`, 0.12, 0.07, [x, BUNKER_FLOOR + 2.78, 0.78], 'metal')
    g.box(`bunker:shower-stall-${i + 1}:drain`, 'dark', [0.18, 0.02, 0.18], [x, BUNKER_FLOOR + 0.09, 2.0])
    g.box(`bunker:shower-stall-${i + 1}:mixer`, 'orange', [0.14, 0.2, 0.06], [x + 0.42, BUNKER_FLOOR + 1.08, 2.62])
  }
  const bathroom = buildBathroomFixtures()
  bathroom.position.set(15.65, BUNKER_FLOOR, 4.55)
  bathroom.name = 'bunker:shared-washroom-fixtures'
  const bunkerShowerFlow = createHomeShowerFlow()
  bunkerShowerFlow.name = 'bunker:shower-water-flow'
  bathroom.add(bunkerShowerFlow)
  X.scene.add(bathroom)
  O.meshes.push(bathroom)
  g.box('bunker:laundry-machine', 'metal', [0.9, 1.1, 0.8], [16.1, BUNKER_FLOOR + 0.55, 1.55])
  g.cylinder('bunker:laundry-door-rim', 0.29, 0.045, [16.1, BUNKER_FLOOR + 0.55, 1.12], 'dark', [Math.PI / 2, 0, 0])
  g.cylinder('bunker:laundry-door-glass', 0.21, 0.05, [16.1, BUNKER_FLOOR + 0.55, 1.08], 'green', [Math.PI / 2, 0, 0])
  g.box('bunker:laundry-label', label('ОБЩАЯ ПРАЧЕЧНАЯ'), [0.92, 0.14, 0.025], [16.1, BUNKER_FLOOR + 1.15, 1.12])
  g.box('bunker:laundry-control', 'orange', [0.18, 0.12, 0.05], [16.1, BUNKER_FLOOR + 0.91, 1.1])
  g.box('bunker:shower-bench', 'wood', [1.6, 0.12, 0.42], [15.8, BUNKER_FLOOR + 0.48, 7.0])
  for (const x of [15.2, 16.4]) g.box('bunker:shower-bench-leg', 'metal', [0.06, 0.46, 0.06], [x, BUNKER_FLOOR + 0.23, 7.0])
  addBunkerLamp(g, 'communal-showers', 14.0, 5.9, 3.4, 7.0, 0xd5eaff)

  return bunkerShowerFlow
}
