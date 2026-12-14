import { BUNKER_FLOOR } from './geometry'
import { HALL_Z0, HALL_Z1, ROOM_X0, ROOM_X1, ROOM_Z0, ROOM_Z1, CABIN_RANGES } from './config'
import type { BunkerGeometry } from './geometry'

export function buildBunkerLayout(g: BunkerGeometry) {
  // Reinforced outer shell and sealed bulkhead hatch; no doorway opens to the streamed surface world.
  g.box('bunker:floor:reinforced-slab', 'castConcrete', [24, 0.3, 20], [14, BUNKER_FLOOR - 0.15, 10])
  g.box('bunker:roof:reinforced-slab', 'castConcrete', [24, 0.3, 20], [14, BUNKER_FLOOR + 3.45, 10])
  g.box('bunker:outer-wall:west', 'castConcrete', [0.3, 3.2, 20], [ROOM_X0, BUNKER_FLOOR + 1.6, 10])
  g.box('bunker:outer-wall:east', 'castConcrete', [0.3, 3.2, 20], [ROOM_X1, BUNKER_FLOOR + 1.6, 10])
  g.box('bunker:outer-wall:north', 'castConcrete', [24, 3.2, 0.3], [14, BUNKER_FLOOR + 1.6, ROOM_Z0])
  g.box('bunker:outer-wall:south', 'castConcrete', [24, 3.2, 0.3], [14, BUNKER_FLOOR + 1.6, ROOM_Z1])
  g.collider(14, BUNKER_FLOOR - 0.15, 10, 24, 0.3, 20)
  g.collider(14, BUNKER_FLOOR + 3.45, 10, 24, 0.3, 20)
  g.collider(ROOM_X0, BUNKER_FLOOR + 1.6, 10, 0.3, 3.2, 20)
  g.collider(ROOM_X1, BUNKER_FLOOR + 1.6, 10, 0.3, 3.2, 20)
  g.collider(14, BUNKER_FLOOR + 1.6, ROOM_Z0, 24, 3.2, 0.3)
  g.collider(14, BUNKER_FLOOR + 1.6, ROOM_Z1, 24, 3.2, 0.3)

  // H-shaped circulation: a short sealed airlock feeds the central spine; four wings have framed doorways.
  g.wallZ('commons-hall', HALL_Z0, ROOM_X0 + 0.15, ROOM_X1 - 0.15, [
    { at: 6.2, width: 1.45 }, { at: 13.8, width: 1.45 }, { at: 21.5, width: 1.45 },
  ])
  g.wallZ('cabins-hall', HALL_Z1, ROOM_X0 + 0.15, ROOM_X1 - 0.15, [
    { at: 5, width: 1.4 }, { at: 11, width: 1.4 }, { at: 17, width: 1.4 }, { at: 23, width: 1.4 },
  ])
  g.wallX('mess-showers', 10.5, ROOM_Z0 + 0.15, HALL_Z0 - 0.1)
  g.wallX('showers-plant', 17.5, ROOM_Z0 + 0.15, HALL_Z0 - 0.1)
  g.wallX('cabin-divider-a', 8, HALL_Z1 + 0.1, ROOM_Z1 - 0.15)
  g.wallX('cabin-divider-b', 14, HALL_Z1 + 0.1, ROOM_Z1 - 0.15)
  g.wallX('cabin-divider-c', 20, HALL_Z1 + 0.1, ROOM_Z1 - 0.15)
  g.wallX('airlock', 4.2, HALL_Z0 + 0.1, HALL_Z1 - 0.1, [{ at: 9.1, width: 1.35 }])
  g.roomPlaque('mess', 6.2, HALL_Z0, 'orange', 1, 'КУХНЯ · СТОЛОВАЯ')
  g.roomPlaque('showers', 13.8, HALL_Z0, 'green', 1, 'ОБЩАЯ ДУШЕВАЯ')
  g.roomPlaque('mechanical', 21.5, HALL_Z0, 'green', 1, 'ВЕНТИЛЯЦИЯ · ФИЛЬТРЫ')
  for (const [i, x] of [5, 11, 17, 23].entries()) g.roomPlaque(`cabin-${i + 1}`, x, HALL_Z1, 'orange', -1, 'ЖИЛАЯ КАЮТА · ТИП А')
  g.box('bunker:hall-kickplate:north', 'dark', [20.4, 0.16, 0.08], [15.6, BUNKER_FLOOR + 0.08, 8.12])
  g.box('bunker:hall-kickplate:south', 'dark', [20.4, 0.16, 0.08], [15.6, BUNKER_FLOOR + 0.08, 10.08])
  for (let i = 0; i < 20; i++) g.box('bunker:hall-floor-marker', i % 3 ? 'dark' : 'orange', [0.42, 0.018, 0.05], [5.45 + i * 1.0, BUNKER_FLOOR + 0.02, 9.12])

  // Zone-specific floor finishes visibly establish that these are rooms, not one box.
  g.floorZone('mess', 'concrete2', 2.2, 0.2, 10.38, 7.88)
  g.floorZone('showers', 'bathTile', 10.62, 0.2, 17.38, 7.88)
  g.floorZone('plant', 'metal', 17.62, 0.2, 25.78, 7.88)
  g.floorZone('spine', 'concrete2', 5.12, 8.12, 25.78, 10.08)
  g.floorZone('airlock', 'hazard', 2.2, 8.12, 4.88, 10.08)
  g.floorJoints('mess', 2.2, 0.2, 10.38, 7.88)
  g.floorJoints('showers', 10.62, 0.2, 17.38, 7.88, 0.6)
  g.floorJoints('plant', 17.62, 0.2, 25.78, 7.88)
  g.floorJoints('spine', 5.12, 8.12, 25.78, 10.08, 1.6)
  g.floorJoints('airlock', 2.2, 8.12, 4.88, 10.08, 0.7)
  for (const cabin of CABIN_RANGES) {
    g.floorZone(`cabin-${cabin.id}`, 'dark', cabin.x0, 10.32, cabin.x1, 19.78)
    g.floorJoints(`cabin-${cabin.id}`, cabin.x0, 10.32, cabin.x1, 19.78)
  }

}
