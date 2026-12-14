import { BUNKER_BED } from '../../../game/home'
import { X } from '../../ctx'
import { buildBedDetails } from '../details'
import { buildPersonalStashBox } from '../fixtures/personal-stash'
import { addBunkerLamp } from './lighting'
import { BUNKER_FLOOR } from './geometry'
import { CABIN_RANGES } from './config'
import type { BunkerGeometry } from './geometry'
import type { objs } from '../../interact/registry'
type ChunkObjects = ReturnType<typeof objs>

export function buildBunkerCabins(g: BunkerGeometry, O: ChunkObjects) {
  // Four private cabins share one repeated bed, wardrobe, desk and personal-storage layout.
  for (const cabin of CABIN_RANGES) {
    const bedX = cabin.x0 + 1.38
    const bedZ = BUNKER_BED.z
    const bed = buildBedDetails()
    bed.position.set(bedX, BUNKER_FLOOR, bedZ)
    bed.rotation.y = -Math.PI / 2
    bed.name = `bunker:cabin-${cabin.id}:bed`
    X.scene.add(bed)
    O.meshes.push(bed)
    O.cols.push(X.phys.staticBox(bedX, BUNKER_FLOOR + 0.34, bedZ, 0.45, 0.34, 1.0, -Math.PI / 2, { kind: 'static', surface: 'wood' }))

    const wardrobeX = cabin.x0 + 1.0
    g.box(`bunker:cabin-${cabin.id}:wardrobe`, 'metal', [0.58, 1.9, 1.5], [wardrobeX, BUNKER_FLOOR + 0.95, 16.4])
    for (const z of [15.95, 16.4, 16.85]) {
      g.box(`bunker:cabin-${cabin.id}:wardrobe-door`, 'dark', [0.035, 1.65, 0.42], [wardrobeX + 0.31, BUNKER_FLOOR + 0.95, z])
      g.box(`bunker:cabin-${cabin.id}:wardrobe-handle`, 'orange', [0.05, 0.16, 0.025], [wardrobeX + 0.34, BUNKER_FLOOR + 0.95, z])
    }
    const deskX = cabin.x0 + 4.35
    g.box(`bunker:cabin-${cabin.id}:desk`, 'wood', [1.15, 0.1, 0.72], [deskX, BUNKER_FLOOR + 0.78, 17.2])
    for (const dx of [-0.48, 0.48]) for (const z of [16.92, 17.48]) g.box(`bunker:cabin-${cabin.id}:desk-leg`, 'dark', [0.06, 0.74, 0.06], [deskX + dx, BUNKER_FLOOR + 0.38, z])
    g.box(`bunker:cabin-${cabin.id}:desk-stool`, 'metal', [0.42, 0.48, 0.42], [deskX, BUNKER_FLOOR + 0.24, 16.3])
    g.box(`bunker:cabin-${cabin.id}:wall-shelf`, 'wood', [0.85, 0.08, 0.24], [deskX, BUNKER_FLOOR + 1.7, 17.55])
    g.box(`bunker:cabin-${cabin.id}:cabinet-light`, 'orange', [0.12, 0.12, 0.06], [deskX - 0.4, BUNKER_FLOOR + 1.3, 17.53])
    const personalBox = buildPersonalStashBox()
    personalBox.position.set(cabin.x0 + 4.25, BUNKER_FLOOR + 0.012, 13.55)
    personalBox.name = `bunker:cabin-${cabin.id}:personal-box`
    X.scene.add(personalBox)
    O.meshes.push(personalBox)
    O.cols.push(X.phys.staticBox(cabin.x0 + 4.25, BUNKER_FLOOR + 0.38, 13.55, 0.45, 0.38, 0.29, 0, { kind: 'static', surface: 'metal' }))
    g.floorZone(`bunk-runner-${cabin.id}`, 'wood', cabin.x0 + 0.8, 11.2, cabin.x0 + 2.2, 14.2)
    const roomLamp = cabin.x0 + (cabin.x1 - cabin.x0) / 2
    addBunkerLamp(g, `cabin-${cabin.id}`, roomLamp, 14.9, 2.0, 4.6, 0xffd9ad)
  }

}
